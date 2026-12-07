-- Busca exata por telefone
SELECT id, telefone, criado_em, atualizado_em
FROM pessoas
WHERE telefone = '5581999990001';

-- Busca por prefixo/DDD
SELECT id, telefone
FROM pessoas
WHERE telefone LIKE '5581%'
ORDER BY telefone
LIMIT 100;

-- Busca por ID externo
SELECT id, telefone, criado_em, atualizado_em
FROM pessoas
WHERE id = 1;

-- Atualização
UPDATE pessoas
SET telefone = '5581999999999'
WHERE id = 1;

-- Identificar telefones duplicados
SELECT telefone, COUNT(*) AS quantidade
FROM pessoas
GROUP BY telefone
HAVING COUNT(*) > 1;

-- Inserção de IDs externos vindos de planilha
INSERT INTO pessoas (id, telefone)
VALUES (10001, '5581999999998');
