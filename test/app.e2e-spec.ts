import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configurarApp } from './../src/app.setup';
import { configurarSwagger } from './../src/swagger';

import { Email, EmailService } from './../src/email/email.service';

const ADMIN = { email: 'admin@teste.local', senha: 'senha-de-teste' };
const NOVO = {
  nome: ' Maria Silva ',
  email: 'Maria@teste.local',
  telefone: '(11) 91234-5678',
  senha: 'senha12345',
  termosDeUso: true,
};
const enviados: Email[] = [];

describe('API (e2e)', () => {
  let app: INestApplication<App>;
  let token: string;

  beforeAll(async () => {
    // Banco em memoria: os testes nao tocam no banco de desenvolvimento.
    process.env.DB_TYPE = 'sqlite';
    process.env.DB_NAME = ':memory:';
    process.env.DB_SYNCHRONIZE = 'true';
    process.env.JWT_SECRET = 'segredo-de-teste';
    process.env.ADMIN_EMAIL = ADMIN.email;
    process.env.ADMIN_SENHA = ADMIN.senha;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(EmailService)
      .useValue({
        enviar: (email: Email) => {
          enviados.push(email);
          return Promise.resolve();
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    configurarApp(app);
    configurarSwagger(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/saude é pública', () => {
    return request(app.getHttpServer())
      .get('/api/saude')
      .expect(200)
      .expect({ status: 'ok', banco: 'better-sqlite3' });
  });

  it('recusa rota protegida sem token ou com token inválido', async () => {
    const http = request(app.getHttpServer());
    await http.get('/api/cores').expect(401);
    await http
      .get('/api/cores')
      .set('Authorization', 'Bearer x.y.z')
      .expect(401);
  });

  it('faz login com o usuário criado pelo ADMIN_EMAIL', async () => {
    const http = request(app.getHttpServer());

    await http
      .post('/api/auth/login')
      .send({ email: ADMIN.email, senha: 'errada' })
      .expect(401);
    await http
      .post('/api/auth/login')
      .send({ email: 'ninguem@teste.local', senha: ADMIN.senha })
      .expect(401);
    await http.post('/api/auth/login').send({ email: 'x' }).expect(400);

    const resposta = await http
      .post('/api/auth/login')
      .send({ email: ' ADMIN@teste.local ', senha: ADMIN.senha })
      .expect(200);
    const corpo = resposta.body as {
      accessToken: string;
      usuario: Record<string, unknown>;
    };
    expect(corpo.usuario).toEqual({
      id: 1,
      nome: 'Administrador',
      email: ADMIN.email,
    });
    token = corpo.accessToken;

    const eu = await http
      .get('/api/auth/eu')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(eu.body).toEqual(corpo.usuario);
  });

  it('cadastra, lista, altera e remove uma cor com o token', async () => {
    const http = request(app.getHttpServer());
    const auth = { Authorization: `Bearer ${token}` };

    const criada = await http
      .post('/api/cores')
      .set(auth)
      .send({ codigo: ' BR ', descricao: 'Branco', sigla: 'BR' })
      .expect(201);
    const cor = criada.body as { id: number; codigo: string; ativo: boolean };
    expect(cor).toMatchObject({ codigo: 'BR', ativo: true });

    await http
      .post('/api/cores')
      .set(auth)
      .send({ codigo: 'BR', descricao: 'Repetida' })
      .expect(409);
    await http.post('/api/cores').set(auth).send({ codigo: 'X' }).expect(400);

    const lista = await http.get('/api/cores').set(auth).expect(200);
    expect(lista.body).toHaveLength(1);

    const alterada = await http
      .patch(`/api/cores/${cor.id}`)
      .set(auth)
      .send({ descricao: 'Branco fosco', ativo: false })
      .expect(200);
    expect(alterada.body).toMatchObject({
      codigo: 'BR',
      descricao: 'Branco fosco',
      ativo: false,
    });

    await http.delete(`/api/cores/${cor.id}`).set(auth).expect(204);
    await http.get(`/api/cores/${cor.id}`).set(auth).expect(404);
  });

  it('cadastra, busca, altera e remove um cliente com o token', async () => {
    const http = request(app.getHttpServer());
    const auth = { Authorization: `Bearer ${token}` };
    const empresa = {
      pessoa: 'J',
      documento: '00.000.000/0001-91',
      nome: ' Vidraçaria Exemplo ',
      razaoSocial: '',
      cep: '30622-460',
      uf: 'mg',
      fone: '(31) 3256-2777',
      email: ' Contato@Exemplo.com.br ',
    };

    await http.get('/api/clientes').expect(401);

    const criado = await http
      .post('/api/clientes')
      .set(auth)
      .send(empresa)
      .expect(201);
    const cliente = criado.body as { id: number };
    expect(criado.body).toMatchObject({
      fornecedor: false,
      cliente: true,
      pessoa: 'J',
      documento: '00000000000191',
      nome: 'Vidraçaria Exemplo',
      razaoSocial: null,
      cep: '30622460',
      uf: 'MG',
      fone: '3132562777',
      email: 'contato@exemplo.com.br',
    });

    // Documento repetido, digito verificador errado, CPF em pessoa juridica e sem classificacao.
    await http.post('/api/clientes').set(auth).send(empresa).expect(409);
    await http
      .post('/api/clientes')
      .set(auth)
      .send({ ...empresa, documento: '00.000.000/0001-92' })
      .expect(400);
    await http
      .post('/api/clientes')
      .set(auth)
      .send({ ...empresa, documento: '529.982.247-25' })
      .expect(400);
    await http
      .post('/api/clientes')
      .set(auth)
      .send({ pessoa: 'F', nome: 'Sem papel', cliente: false })
      .expect(400);
    await http
      .post('/api/clientes')
      .set(auth)
      .send({ pessoa: 'F' })
      .expect(400);

    // Pessoa fisica sem documento: mais de um cadastro pode ficar sem CPF.
    const pessoa = await http
      .post('/api/clientes')
      .set(auth)
      .send({ pessoa: 'F', nome: 'Ana Souza', nascimento: '1990-05-20' })
      .expect(201);
    expect(pessoa.body).toMatchObject({
      documento: null,
      nascimento: '1990-05-20',
    });
    await http
      .post('/api/clientes')
      .set(auth)
      .send({ pessoa: 'F', nome: 'Bruno Lima', fornecedor: true })
      .expect(201);

    const todos = await http.get('/api/clientes').set(auth).expect(200);
    expect((todos.body as { nome: string }[]).map((c) => c.nome)).toEqual([
      'Ana Souza',
      'Bruno Lima',
      'Vidraçaria Exemplo',
    ]);
    const porNome = await http
      .get('/api/clientes')
      .query({ busca: 'vidra' })
      .set(auth)
      .expect(200);
    expect(porNome.body).toHaveLength(1);
    const porDocumento = await http
      .get('/api/clientes')
      .query({ busca: '00.000.000/0001' })
      .set(auth)
      .expect(200);
    expect(porDocumento.body).toHaveLength(1);

    const alterado = await http
      .patch(`/api/clientes/${cliente.id}`)
      .set(auth)
      .send({ fornecedor: true, numero: '35', fone: '' })
      .expect(200);
    expect(alterado.body).toMatchObject({
      fornecedor: true,
      numero: '35',
      fone: null,
      documento: '00000000000191',
    });
    // O CNPJ gravado nao vale como CPF.
    await http
      .patch(`/api/clientes/${cliente.id}`)
      .set(auth)
      .send({ pessoa: 'F' })
      .expect(400);

    await http.delete(`/api/clientes/${cliente.id}`).set(auth).expect(204);
    await http.get(`/api/clientes/${cliente.id}`).set(auth).expect(404);
  });

  it('cadastra um usuário e já devolve o token', async () => {
    const http = request(app.getHttpServer());

    await http
      .post('/api/auth/cadastro')
      .send({ ...NOVO, termosDeUso: false })
      .expect(400);
    await http
      .post('/api/auth/cadastro')
      .send({ ...NOVO, telefone: '123' })
      .expect(400);
    await http
      .post('/api/auth/cadastro')
      .send({ ...NOVO, senha: 'curta' })
      .expect(400);

    const resposta = await http
      .post('/api/auth/cadastro')
      .send(NOVO)
      .expect(201);
    const corpo = resposta.body as {
      accessToken: string;
      usuario: Record<string, unknown>;
    };
    expect(corpo.usuario).toMatchObject({
      nome: 'Maria Silva',
      email: 'maria@teste.local',
    });
    await http
      .get('/api/auth/eu')
      .set('Authorization', `Bearer ${corpo.accessToken}`)
      .expect(200);

    await http.post('/api/auth/cadastro').send(NOVO).expect(409);
  });

  it('cadastra materiais com as regras de cada grupo', async () => {
    const http = request(app.getHttpServer());
    const auth = { Authorization: `Bearer ${token}` };

    await http.get('/api/materiais').expect(401);

    const forn = await http
      .post('/api/clientes')
      .set(auth)
      .send({
        pessoa: 'F',
        nome: 'Distribuidora Vidro',
        fornecedor: true,
        cliente: false,
      })
      .expect(201);
    const naoForn = await http
      .post('/api/clientes')
      .set(auth)
      .send({ pessoa: 'F', nome: 'Só cliente' })
      .expect(201);
    const fornecedorId = (forn.body as { id: number }).id;

    // Vidro: detalhe obrigatorio, espessura obrigatoria, codigo em maiusculas.
    const vidro = {
      grupo: '03',
      codigo: ' vd08inc ',
      descricao: 'Vidro incolor 8 mm',
      unidade: 'm2',
      chapa: {
        larguraMm: 3210,
        alturaMm: 2200,
        espessuraMm: 8,
        valorM2: 145.5,
        arredondamentoCm: 5,
      },
      fornecedores: [{ fornecedorId, codigoNoFornecedor: 'INC-8' }],
    };
    await http
      .post('/api/materiais')
      .set(auth)
      .send({ ...vidro, chapa: undefined })
      .expect(400);
    await http
      .post('/api/materiais')
      .set(auth)
      .send({ ...vidro, chapa: { ...vidro.chapa, espessuraMm: 0 } })
      .expect(400);
    await http
      .post('/api/materiais')
      .set(auth)
      .send({
        ...vidro,
        perfil: { comprimentoBarraMm: 6000, pesoMetroKg: 1, tipoSecao: 'S' },
      })
      .expect(400);
    await http
      .post('/api/materiais')
      .set(auth)
      .send({
        ...vidro,
        fornecedores: [{ fornecedorId: (naoForn.body as { id: number }).id }],
      })
      .expect(400);

    const criado = await http
      .post('/api/materiais')
      .set(auth)
      .send(vidro)
      .expect(201);
    const material = criado.body as { id: number };
    expect(criado.body).toMatchObject({
      grupo: '03',
      codigo: 'VD08INC',
      unidade: 'M2',
      ativo: true,
      perfil: null,
      chapa: {
        espessuraMm: 8,
        valorM2: 145.5,
        arredondamentoCm: 5,
        rotaciona: false,
      },
      fornecedores: [
        { fornecedorId, codigoNoFornecedor: 'INC-8', prioridade: 1 },
      ],
    });
    await http.post('/api/materiais').set(auth).send(vidro).expect(409);

    // Acessorio: embalagem zerada vira 1.
    const acessorio = await http
      .post('/api/materiais')
      .set(auth)
      .send({
        grupo: '02',
        codigo: 'PAR-4.2X13',
        descricao: 'Parafuso 4,2 x 13',
        valorNatural: 12,
        acessorio: { embalagem: 'cx', qtdEmbalagem: 0 },
      })
      .expect(201);
    expect(acessorio.body).toMatchObject({
      acessorio: { embalagem: 'CX', qtdEmbalagem: 1 },
    });

    // Perfil vendido por metro exige o valor do metro.
    const perfil = {
      grupo: '01',
      codigo: 'SU-001',
      descricao: 'Trilho superior',
      perfil: { comprimentoBarraMm: 6000, pesoMetroKg: 0.512, tipoSecao: 'P' },
    };
    await http.post('/api/materiais').set(auth).send(perfil).expect(400);
    await http
      .post('/api/materiais')
      .set(auth)
      .send({
        ...perfil,
        perfil: { ...perfil.perfil, tipoSecao: 'S' },
        equivalencias: [
          { fabricante: 'alcoa', codigo: 'a-123', pesoMetroKg: 0.5 },
        ],
      })
      .expect(201);

    const so03 = await http
      .get('/api/materiais?grupo=03')
      .set(auth)
      .expect(200);
    expect(so03.body).toHaveLength(1);
    const busca = await http
      .get('/api/materiais?busca=parafuso')
      .set(auth)
      .expect(200);
    expect(busca.body).toHaveLength(1);

    // Grupo e codigo nao mudam; listas enviadas substituem as gravadas.
    await http
      .patch(`/api/materiais/${material.id}`)
      .set(auth)
      .send({ codigo: 'X' })
      .expect(400);
    const alterado = await http
      .patch(`/api/materiais/${material.id}`)
      .set(auth)
      .send({
        chapa: { ...vidro.chapa, valorM2: 150 },
        fornecedores: [],
        ativo: false,
      })
      .expect(200);
    expect(alterado.body).toMatchObject({
      ativo: false,
      chapa: { valorM2: 150 },
      fornecedores: [],
    });

    const ativos = await http
      .get('/api/materiais?ativos=true')
      .set(auth)
      .expect(200);
    expect(ativos.body).toHaveLength(2);

    await http.delete(`/api/materiais/${material.id}`).set(auth).expect(204);
    await http.get(`/api/materiais/${material.id}`).set(auth).expect(404);
  });

  it('cadastra esquadria com as regras do modelo', async () => {
    const http = request(app.getHttpServer());
    const auth = { Authorization: `Bearer ${token}` };
    const material = async (corpo: object) =>
      (
        (await http.post('/api/materiais').set(auth).send(corpo).expect(201))
          .body as { id: number }
      ).id;

    const perfil = await material({
      grupo: '01',
      codigo: 'ESQ-P1',
      descricao: 'Marco',
      perfil: { comprimentoBarraMm: 6000, pesoMetroKg: 0.8, tipoSecao: 'S' },
    });
    const acessorio = await material({
      grupo: '02',
      codigo: 'ESQ-A1',
      descricao: 'Roldana',
      acessorio: { qtdEmbalagem: 1 },
    });
    const vidro = await material({
      grupo: '03',
      codigo: 'ESQ-V1',
      descricao: 'Vidro 6mm',
      chapa: {
        larguraMm: 3200,
        alturaMm: 2200,
        espessuraMm: 6,
        valorM2: 100,
        arredondamentoCm: 5,
      },
    });

    const modelo = {
      codigo: ' jc2 ',
      descricao: 'Janela correr 2 folhas',
      serie: 'suprema',
      o: '1025',
      larguraMin: 600,
      larguraMax: 2400,
      componentes: [
        {
          classe: 'AL',
          materialId: perfil,
          quantidade: '2',
          uso: 'L',
          formula: 'L - 26',
          angulo: '45/45',
        },
        {
          classe: 'AM',
          materialId: acessorio,
          quantidade: '4',
          uso: 'C',
          condicao: 'q=10',
        },
        {
          classe: 'CH',
          materialId: vidro,
          quantidade: '2',
          uso: 'L',
          formula: '(L-128)/2',
          uso2: 'H',
          formula2: 'H-127',
        },
        {
          classe: 'AL',
          materialId: perfil,
          quantidade: '2',
          uso: 'H',
          formula: 'H',
          angulo: '90/90',
        },
      ],
    };

    await http.get('/api/esquadrias').expect(401);
    await http
      .post('/api/esquadrias')
      .set(auth)
      .send({ ...modelo, serie: '' })
      .expect(400);
    // material na classe errada
    await http
      .post('/api/esquadrias')
      .set(auth)
      .send({
        ...modelo,
        componentes: [{ classe: 'AL', materialId: vidro, quantidade: '1' }],
      })
      .expect(400);
    // parenteses
    await http
      .post('/api/esquadrias')
      .set(auth)
      .send({
        ...modelo,
        componentes: [{ ...modelo.componentes[0], formula: '(L-26' }],
      })
      .expect(400);
    // perfil sem angulo
    await http
      .post('/api/esquadrias')
      .set(auth)
      .send({
        ...modelo,
        componentes: [{ ...modelo.componentes[0], angulo: '' }],
      })
      .expect(400);
    // acessorio com quantidade e formula
    await http
      .post('/api/esquadrias')
      .set(auth)
      .send({
        ...modelo,
        componentes: [{ ...modelo.componentes[1], formula: 'L' }],
      })
      .expect(400);
    await http
      .post('/api/esquadrias')
      .set(auth)
      .send({ ...modelo, larguraMin: 3000 })
      .expect(400);

    const criada = await http
      .post('/api/esquadrias')
      .set(auth)
      .send(modelo)
      .expect(201);
    const esq = criada.body as {
      id: number;
      componentes: {
        classe: string;
        ordem: number;
        formula: string | null;
        material: { codigo: string };
      }[];
    };
    expect(criada.body).toMatchObject({
      codigo: 'JC2',
      serie: 'SUPREMA',
      o: '1025',
    });
    expect(
      esq.componentes
        .filter((c) => c.classe === 'AL')
        .map((c) => [c.ordem, c.formula]),
    ).toEqual([
      [1, 'L-26'],
      [2, 'H'],
    ]);
    expect(esq.componentes.find((c) => c.classe === 'AM')).toMatchObject({
      condicao: 'Q=10',
    });
    await http.post('/api/esquadrias').set(auth).send(modelo).expect(409);

    const lista = await http
      .get('/api/esquadrias?busca=janela')
      .set(auth)
      .expect(200);
    expect(lista.body).toMatchObject([{ codigo: 'JC2', totalComponentes: 4 }]);
    const series = await http
      .get('/api/esquadrias/series')
      .set(auth)
      .expect(200);
    expect(series.body).toEqual(['SUPREMA']);

    // Material em uso nao sai.
    await http.delete(`/api/materiais/${perfil}`).set(auth).expect(409);

    const copia = await http
      .post(`/api/esquadrias/${esq.id}/duplicar`)
      .set(auth)
      .send({ codigo: 'jc2b' })
      .expect(201);
    expect(copia.body).toMatchObject({
      codigo: 'JC2B',
      descricao: 'JANELA CORRER 2 FOLHAS',
    });
    expect((copia.body as { componentes: unknown[] }).componentes).toHaveLength(
      4,
    );
    await http
      .post(`/api/esquadrias/${esq.id}/duplicar`)
      .set(auth)
      .send({ codigo: 'JC2' })
      .expect(409);

    const alterada = await http
      .patch(`/api/esquadrias/${esq.id}`)
      .set(auth)
      .send({ descricao: 'Janela 2F', componentes: [modelo.componentes[1]] })
      .expect(200);
    expect(alterada.body).toMatchObject({
      descricao: 'JANELA 2F',
      componentes: [{ classe: 'AM' }],
    });

    await http.delete(`/api/esquadrias/${esq.id}`).set(auth).expect(204);
    await http
      .delete(`/api/esquadrias/${(copia.body as { id: number }).id}`)
      .set(auth)
      .expect(204);
    await http.delete(`/api/materiais/${perfil}`).set(auth).expect(204);
  });

  it('parâmetros: cria com os padrões e altera', async () => {
    const http = request(app.getHttpServer());
    const auth = { Authorization: `Bearer ${token}` };
    const padrao = await http.get('/api/parametros').set(auth).expect(200);
    expect(padrao.body).toMatchObject({
      descontoSerra4545: 5,
      acrescimoPeso: 2.5,
      maoObraPor: 'K',
      maoObraSobre: 'L',
    });
    await http
      .patch('/api/parametros')
      .set(auth)
      .send({ valorKgSolido: 40, maoObraPor: 'X' })
      .expect(400);
    const alterado = await http
      .patch('/api/parametros')
      .set(auth)
      .send({ valorKgSolido: 40, ipiCompraSolido: 10 })
      .expect(200);
    expect((alterado.body as { valorKgSolido: number }).valorKgSolido).toBe(40);
    const empresa = await http
      .patch('/api/parametros')
      .set(auth)
      .send({ empresaNome: ' Alupapa Esquadrias ', empresaCnpj: '' })
      .expect(200);
    expect(empresa.body).toMatchObject({
      empresaNome: 'Alupapa Esquadrias',
      empresaCnpj: null,
    });
  });

  it('obra: itens com composição própria e cálculo de pesos e custos', async () => {
    const http = request(app.getHttpServer());
    const auth = { Authorization: `Bearer ${token}` };
    const criar = async (url: string, corpo: object) =>
      (await http.post(url).set(auth).send(corpo).expect(201)).body as {
        id: number;
      };

    const perfil = await criar('/api/materiais', {
      grupo: '01',
      codigo: 'OB-P1',
      descricao: 'Marco',
      perfil: { comprimentoBarraMm: 6000, pesoMetroKg: 0.8, tipoSecao: 'S' },
    });
    const outroPerfil = await criar('/api/materiais', {
      grupo: '01',
      codigo: 'OB-P2',
      descricao: 'Travessa',
      perfil: { comprimentoBarraMm: 6000, pesoMetroKg: 1, tipoSecao: 'S' },
    });
    const esquadria = await criar('/api/esquadrias', {
      codigo: 'OBJ1',
      descricao: 'Janela de teste',
      serie: 'TESTE',
      larguraMin: 500,
      larguraMax: 2000,
      componentes: [
        {
          classe: 'AL',
          materialId: perfil.id,
          quantidade: '2',
          uso: 'L',
          formula: 'L-26',
          angulo: '90/90',
        },
      ],
    });

    await http
      .post('/api/obras')
      .set(auth)
      .send({ nome: 'Sem número' })
      .expect(201)
      .expect((r) =>
        expect((r.body as { numero: string }).numero).toMatch(/^\d{4}\/\d{2}$/),
      );
    const obra = await criar('/api/obras', {
      numero: 'T-01',
      nome: 'Residência teste',
      valorKgSolido: 30,
    });
    await http
      .post(`/api/obras/${obra.id}/itens`)
      .set(auth)
      .send({ esquadriaId: esquadria.id, largura: 1026 })
      .expect(400);

    const resposta = await http
      .post(`/api/obras/${obra.id}/itens`)
      .set(auth)
      .send({
        esquadriaId: esquadria.id,
        quantidade: 3,
        largura: 2026,
        altura: 1000,
      })
      .expect(201);
    const item = resposta.body as {
      id: number;
      numero: number;
      avisos: string[];
    };
    expect(item.numero).toBe(10);
    expect(item.avisos[0]).toContain('largura');

    // A composição do modelo foi copiada para o item.
    const composicao = await http
      .get(`/api/obras/${obra.id}/itens/${item.id}/composicao`)
      .set(auth)
      .expect(200);
    const linhas = composicao.body as { origem: string; formula: string }[];
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({ origem: 'E', formula: 'L-26' });
    const daObra = await http
      .get(`/api/obras/${obra.id}/composicao`)
      .set(auth)
      .expect(200);
    const linhasObra = daObra.body as { item: { numero: number } }[];
    expect(linhasObra.map((l) => l.item.numero)).toEqual([10]);

    // Peso = 2,000 m x 0,8 kg/m x 2 x 3 itens x (1 + 2,5% de acréscimo).
    const calculo = async () =>
      (await http.get(`/api/obras/${obra.id}/calculo`).set(auth).expect(200))
        .body as {
        itens: { pesos: { total: number }; erros: string[] }[];
        listaCorte: unknown[];
        pesos: { total: number };
      };
    let r = await calculo();
    expect(r.itens[0].erros).toEqual([]);
    expect(r.itens[0].pesos.total).toBeCloseTo(9.84, 3);

    // Ajuste só neste item: troca o perfil; o modelo continua igual.
    await http
      .put(`/api/obras/${obra.id}/itens/${item.id}/composicao`)
      .set(auth)
      .send({
        componentes: [
          {
            origem: 'C',
            classe: 'AL',
            materialId: outroPerfil.id,
            quantidade: '1',
            formula: 'H',
            angulo: '90/90',
          },
        ],
      })
      .expect(400);
    await http
      .put(`/api/obras/${obra.id}/itens/${item.id}/composicao`)
      .set(auth)
      .send({
        componentes: [
          {
            origem: 'E',
            classe: 'AL',
            materialId: outroPerfil.id,
            quantidade: '1',
            formula: 'H',
            angulo: '90/90',
          },
        ],
      })
      .expect(200);
    r = await calculo();
    expect(r.itens[0].pesos.total).toBeCloseTo(1 * 1 * 3 * 1.025, 3);
    const modelo = await http
      .get(`/api/esquadrias/${esquadria.id}`)
      .set(auth)
      .expect(200);
    expect(
      (modelo.body as { componentes: { materialId: number }[] }).componentes[0]
        .materialId,
    ).toBe(perfil.id);

    // Duplicar leva a composição ajustada.
    const copia = await criar(`/api/obras/${obra.id}/duplicar`, {
      numero: 'T-02',
    });
    const calculoCopia = await http
      .get(`/api/obras/${copia.id}/calculo`)
      .set(auth)
      .expect(200);
    expect(
      (calculoCopia.body as { pesos: { total: number } }).pesos.total,
    ).toBeCloseTo(3.075, 3);

    // Recompor volta para o modelo.
    await http
      .post(`/api/obras/${obra.id}/itens/${item.id}/recompor`)
      .set(auth)
      .expect(201);
    r = await calculo();
    expect(r.itens[0].pesos.total).toBeCloseTo(9.84, 3);

    // Aproveitamento: 6 cortes de 2005 mm (2000 + 5 da serra) = 2 por barra de 6000 = 3 barras.
    const aprov = (
      await http.get(`/api/obras/${obra.id}/calculo`).set(auth).expect(200)
    ).body as {
      itens: { pesosBrutos: { total: number } }[];
      aproveitamento: {
        barras: number;
        perda: number;
        grupos: { sobras: { medida: number; quantidade: number }[] }[];
      };
    };
    expect(aprov.aproveitamento.barras).toBe(3);
    expect(aprov.itens[0].pesosBrutos.total).toBeCloseTo(
      3 * 6 * 0.8 * 1.025,
      3,
    );
    expect(aprov.aproveitamento.grupos[0].sobras).toEqual([
      { medida: 1990, quantidade: 3 },
    ]);

    // Preço: sem método escolhido ainda, a API pede o método.
    await http.get(`/api/obras/${obra.id}/preco`).set(auth).expect(400);
    await http
      .post(`/api/obras/${obra.id}/preco`)
      .set(auth)
      .send({ metodo: 7, valor: 10 })
      .expect(400);
    const preco1 = await http
      .post(`/api/obras/${obra.id}/preco`)
      .set(auth)
      .send({ metodo: 1, valor: 50 })
      .expect(200);
    expect(
      (preco1.body as { itens: { valorVenda: number }[] }).itens[0].valorVenda,
    ).toBeCloseTo(9.84 * 50, 2);

    // Método 8: alumínio (30 R$/kg + 10% de IPI) com a perda das barras (50%) + 10% de lucro.
    await http
      .post(`/api/obras/${obra.id}/preco`)
      .set(auth)
      .send({ metodo: 8, valor: 10 })
      .expect(200);
    const guardado = (
      await http.get(`/api/obras/${obra.id}/preco`).set(auth).expect(200)
    ).body as {
      config: { metodo: number };
      fatores: { perda: number };
      itens: { valorVenda: number }[];
      resumo: { valorVenda: number; lucro: number };
    };
    expect(guardado.config.metodo).toBe(8);
    expect(guardado.fatores.perda).toBe(50);
    expect(guardado.itens[0].valorVenda).toBeCloseTo(
      9.84 * 30 * 1.1 * 1.5 * 1.1,
      1,
    );
    expect(guardado.resumo.lucro).toBeGreaterThan(0);

    await http
      .delete(`/api/obras/${obra.id}/itens/${item.id}`)
      .set(auth)
      .expect(204);
    await http.delete(`/api/obras/${obra.id}`).set(auth).expect(204);
  });

  it('esqueci a senha: manda o link e troca a senha uma vez só', async () => {
    const http = request(app.getHttpServer());

    // E-mail desconhecido: mesma resposta, nenhum e-mail enviado.
    await http
      .post('/api/auth/esqueci-senha')
      .send({ email: 'ninguem@teste.local' })
      .expect(200);
    expect(enviados).toHaveLength(0);

    await http
      .post('/api/auth/esqueci-senha')
      .send({ email: 'maria@teste.local' })
      .expect(200);
    expect(enviados).toHaveLength(1);
    expect(enviados[0].para).toBe('maria@teste.local');
    const token = /token=([0-9a-f]+)/.exec(enviados[0].texto)?.[1];
    expect(token).toHaveLength(64);

    await http
      .post('/api/auth/redefinir-senha')
      .send({ token: 'errado', senha: 'novaSenha123' })
      .expect(400);
    await http
      .post('/api/auth/redefinir-senha')
      .send({ token, senha: 'novaSenha123' })
      .expect(200);
    await http
      .post('/api/auth/redefinir-senha')
      .send({ token, senha: 'outraSenha123' })
      .expect(400);

    await http
      .post('/api/auth/login')
      .send({ email: 'maria@teste.local', senha: NOVO.senha })
      .expect(401);
    await http
      .post('/api/auth/login')
      .send({ email: 'maria@teste.local', senha: 'novaSenha123' })
      .expect(200);
  });

  it('publica o OpenAPI com as rotas e o esquema bearer', async () => {
    const resposta = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);
    const doc = resposta.body as {
      paths: Record<string, unknown>;
      components: { securitySchemes: Record<string, unknown> };
    };
    expect(Object.keys(doc.paths)).toEqual(
      expect.arrayContaining([
        '/api/auth/login',
        '/api/auth/eu',
        '/api/cores',
        '/api/materiais',
      ]),
    );
    expect(doc.components.securitySchemes).toHaveProperty('bearer');
  });
});
