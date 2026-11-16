import express from 'express';
import dotenv from 'dotenv';
import { pool } from './config/database.js';
import cors from 'cors';

dotenv.config();

const app = express();
app.use(express.json());

app.use(cors());
app.use(express.json())

// ================= ROTA PARA REALIZAR PEDIDOS =================
app.post('/pedidos', async (req, res) => {
  const { token, produtos, endereco, formapagamento } = req.body;

  // 1. Validação: confere token e se 'produtos' é uma lista com itens
  if (!token || !Array.isArray(produtos) || produtos.length === 0, !endereco, formapagamento) {
    return res.status(400).json({ error: 'Token e uma lista de produtos são obrigatórios.' });
  }

  try {
    // 2. Garante que a tabela de pedidos existe
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`venda\` (
       
       ID INT AUTO_INCREMENT PRIMARY KEY,
        CPF_CLIENTE VARCHAR(255) NOT NULL,
        [CÓDIGO PRODUTO] INT NOT NULL,
        QUANTIDADE INT DEFAULT 1,
        DATA_PEDIDO TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ENDEREÇO  VARCHAR(255) NOT NULL,
        FORMA DE PAGAMENTO  VARCHAR(255) NOT NULL,
        VALOR   DOUBLE  NOT NULL,
       
      )
    `);

    // 3. Busca o usuário correspondente ao token
    const [usuarios]: any = await pool.query(
      'SELECT CPF, NOME FROM `criar conta` WHERE TOKEN = ?',
      [token]
    );

    if (usuarios.length === 0) {
      return res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
    }

    // Correção: define usuarioLogado a partir do resultado da busca
    const usuarioLogado = usuarios[0];
    const total = produtos.reduce((acc:any,item:any)=>acc+item.preco,0);

    // 4. Monta as linhas para inserir todos os itens no banco
    const valoresParaInserir = produtos.map((item: any) => [
      usuarioLogado.CPF,
      item.produtoId,
      item.quantidade || 1,  
        endereco, formapagamento, total
    ]);

    // 5. Inserção múltipla em lote (INSERT INTO ... VALUES ?)
    const queryMultipla = 'INSERT INTO `pedidos` (CPF_CLIENTE, PRODUTO_ID, QUANTIDADE, ENDEREÇO, `FORMA DE PAGAMENTO`, VALOR) VALUES ?';
    await pool.query(queryMultipla, [valoresParaInserir]);

    // 6. Retorna o sucesso informando a quantidade de itens salvos
    return res.status(201).json({
      mensagem: 'Pedido realizado com sucesso!',
      cliente: usuarioLogado.NOME,
      totalItens: produtos.length,
      total: total
    });

  } catch (error: any) {
    console.error('Erro ao salvar lista de pedidos:', error);
    return res.status(500).json({ error: 'Erro interno ao salvar os pedidos.' });
  }
});
// ================= ROTA PARA INSERIR PRODUTO (E CRIAR A TABELA SE NÃO EXISTIR) =================
app.post('/produtos', async (req, res) => {
const { nome, preco } = req.body;

// Validação simples
if (!nome || !preco) {
return res.status(400).json({ error: 'Nome e preço são obrigatórios.' });
}

try {
// 1. Cria a tabela 'produtos-vini' se ela ainda não existir no banco
await pool.query(`
CREATE TABLE IF NOT EXISTS \`produtos-vini\` (
id INT AUTO_INCREMENT PRIMARY KEY,
nome VARCHAR(255) NOT NULL,
preco DECIMAL(10, 2) NOT NULL,
criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
`);

// 2. Insere o produto digitado pelo usuário
const queryCadastro = `INSERT INTO \`produtos-vini\` (nome, preco) VALUES (?, ?)`;
await pool.query(queryCadastro, [nome, preco]);

res.status(201).json({ mensagem: 'Produto inserido com sucesso!' });
} catch (error: any) {
console.error('Erro ao inserir produto:', error);
res.status(500).json({ error: 'Erro interno ao salvar o produto.' });
}
});

// ================= ROTA PARA VISUALIZAR OS PRODUTOS =================
app.get('/produtos', async (req, res) => {
try {
// Verifica se a tabela existe antes de ler para evitar erro de tabela fantasma
const [tabelas]: any = await pool.query("SHOW TABLES LIKE 'produto'");

if (tabelas.length === 0) {
// Se a tabela não existe, significa que nenhum produto foi cadastrado ainda
return res.json([]);
}

const [rows] = await pool.query('SELECT * FROM `produto` ORDER BY `CODIGO DO PRODUTO` DESC');
res.json(rows);
} catch (error: any) {
console.error('Erro ao buscar produtos:', error);
res.status(500).json({ error: 'Erro ao buscar os produtos.' });
}
});

// Suas rotas antigas continuam aqui...
app.get('/descobrir-tabelas', async (req, res) => {
try {
const [rows]: any = await pool.query('SHOW TABLES');
const tabelas = rows.map((row: any) => Object.values(row)[0]);
res.json({ tabelas });
} catch (error) {
res.status(500).json({ error: 'Erro' });
}
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
console.log(`Servidor rodando na porta ${PORT} 🚀`);

// === NOVO TESTE DE CONEXÃO DIRETA COM O BANCO ===
pool.getConnection()
.then((connection) => {
console.log('✅ SUCESSO: O Node.js conseguiu conectar no banco MySQL!');
connection.release();
})
.catch((error) => {
console.log('\n❌ ERRO CRÍTICO NO BANCO DE DADOS:');
console.log(error.message);
console.log('Verifique a senha, o usuário ou se o servidor robb0253.publiccloud.com.br está bloqueando conexões externas.\n');
});
});
