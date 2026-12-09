-- Dados de teste do SGEC.
-- Limpa os dados existentes e cria 10 registros em cada tabela principal.
SET search_path TO sgec, public;

TRUNCATE TABLE
    checkins,
    historico_reservas,
    reserva_recursos,
    integrantes_reserva,
    espaco_recursos,
    bloqueios,
    reservas,
    disponibilidade,
    espacos,
    recursos,
    usuarios,
    empresas
RESTART IDENTITY CASCADE;

INSERT INTO empresas
    (razao_social, nome_fantasia, cnpj, telefone, email, responsavel)
SELECT
    'Empresa Teste ' || n,
    'Empresa ' || n,
    lpad((10000000000000 + n)::text, 14, '0'),
    '(11) 9' || lpad(n::text, 8, '0'),
    'empresa' || n || '@teste.com.br',
    'Responsavel Teste ' || n
FROM generate_series(1, 10) AS n;

INSERT INTO usuarios
    (nome, email, senha_hash, documento, telefone, perfil, empresa_id)
SELECT
    CASE
        WHEN n = 1 THEN 'Administrador Teste'
        WHEN n = 2 THEN 'Gestor Teste'
        WHEN n = 3 THEN 'Recepcao Teste'
        ELSE 'Solicitante Teste ' || n
    END,
    CASE
        WHEN n = 1 THEN 'admin.teste@sgec.com.br'
        WHEN n = 2 THEN 'gestor.teste@sgec.com.br'
        WHEN n = 3 THEN 'recepcao.teste@sgec.com.br'
        ELSE 'usuario' || n || '@teste.com.br'
    END,
    '$2a$10$ICcUG6DEyXlO3/.IMN49fuAKqQjBUo/HzAQY9l1cD9zhBCJXKXo9a',
    lpad((90000000000 + n)::text, 11, '0'),
    '(11) 9' || lpad(n::text, 8, '0'),
    CASE
        WHEN n = 1 THEN 'ADMIN'
        WHEN n = 2 THEN 'GESTOR'
        WHEN n = 3 THEN 'RECEPCAO'
        ELSE 'SOLICITANTE'
    END,
    CASE WHEN n <= 3 THEN NULL ELSE n - 3 END
FROM generate_series(1, 10) AS n;

INSERT INTO espacos
    (nome, tipo, capacidade, descricao, localizacao)
SELECT
    'Espaco Teste ' || n,
    CASE (n - 1) % 5
        WHEN 0 THEN 'COWORKING'
        WHEN 1 THEN 'LABORATORIO'
        WHEN 2 THEN 'SALA_REUNIAO'
        WHEN 3 THEN 'AUDITORIO'
        ELSE 'ESTACAO'
    END,
    10 + n,
    'Espaco criado automaticamente para testes.',
    'Area de Teste ' || n
FROM generate_series(1, 10) AS n;

INSERT INTO disponibilidade
    (espaco_id, dia_semana, hora_inicio, hora_fim, uso_externo)
SELECT e.id, dia, TIME '08:00', TIME '18:00', TRUE
FROM espacos e
CROSS JOIN generate_series(1, 5) AS dia;

INSERT INTO recursos
    (nome, tipo, descricao, unidade)
SELECT
    'Recurso Teste ' || n,
    CASE WHEN n % 2 = 0 THEN 'INSUMO' ELSE 'EQUIPAMENTO' END,
    'Recurso criado automaticamente para testes.',
    CASE WHEN n % 2 = 0 THEN 'UN' ELSE 'KIT' END
FROM generate_series(1, 10) AS n;

INSERT INTO espaco_recursos
    (espaco_id, recurso_id, quantidade)
SELECT
    e.id,
    r.id,
    1 + ((e.id + r.id) % 5)
FROM espacos e
JOIN recursos r ON r.id <= 10
WHERE r.id % 3 = e.id % 3;

INSERT INTO reservas
    (espaco_id, solicitante_id, empresa_id, inicio, fim,
     quantidade_pessoas, finalidade, observacoes, status)
SELECT
    e.id,
    u.id,
    u.empresa_id,
    (CURRENT_DATE + 10 + e.id) + TIME '09:00',
    (CURRENT_DATE + 10 + e.id) + TIME '10:00',
    1 + (e.id % 5),
    'Teste de reserva ' || e.id,
    'Registro gerado automaticamente.',
    CASE (e.id - 1) % 4
        WHEN 0 THEN 'PENDENTE'
        WHEN 1 THEN 'APROVADA'
        WHEN 2 THEN 'RECUSADA'
        ELSE 'CANCELADA'
    END
FROM espacos e
JOIN usuarios u ON u.id = 4 + ((e.id - 1) % 7)
WHERE e.id <= 10;

INSERT INTO historico_reservas
    (reserva_id, status_anterior, status_novo, usuario_id, justificativa)
SELECT
    r.id,
    NULL,
    r.status,
    CASE WHEN r.status = 'PENDENTE' THEN NULL ELSE 2 END,
    CASE WHEN r.status = 'RECUSADA' THEN 'Reserva recusada no lote de teste.' ELSE NULL END
FROM reservas r;

INSERT INTO integrantes_reserva
    (reserva_id, nome, documento, email)
SELECT
    r.id,
    'Integrante ' || r.id,
    lpad((80000000000 + r.id)::text, 11, '0'),
    'integrante' || r.id || '@teste.com.br'
FROM reservas r;

INSERT INTO reserva_recursos
    (reserva_id, recurso_id, quantidade, observacao)
SELECT
    r.id,
    ((r.id - 1) % 10) + 1,
    1,
    'Solicitacao gerada no lote de teste.'
FROM reservas r;

INSERT INTO bloqueios
    (espaco_id, inicio, fim, motivo, criado_por, ativo)
SELECT
    e.id,
    (CURRENT_DATE + 30 + e.id) + TIME '12:00',
    (CURRENT_DATE + 30 + e.id) + TIME '14:00',
    'Bloqueio gerado para testes.',
    2,
    TRUE
FROM espacos e
WHERE e.id <= 10;

INSERT INTO checkins
    (reserva_id, checkin_em, checkout_em, registrado_por)
SELECT
    r.id,
    r.inicio,
    r.fim,
    3
FROM reservas r
WHERE r.status = 'APROVADA';
