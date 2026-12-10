# Acervo: gestão de biblioteca

Sistema simples de gerenciamento de acervo para bibliotecas públicas e escolas da rede pública que ainda não contam com nenhuma ferramenta de controle.

## O problema

Em muitas bibliotecas públicas e escolas, o registro de livros e de quem os retirou ainda é feito em cadernos ou planilhas soltas. Isso causa perda de exemplares e dificuldade para saber o que existe no acervo e o que está emprestado.

## O que o sistema faz

- Tela de login e painel com o resumo do acervo
- Cadastro, pesquisa, edição e exclusão de **clientes** (CPF, telefone, e-mail, endereço, condição de estudante, instituição, matrícula e foto)
- Cadastro, pesquisa, edição e exclusão de **livros** (autores, descrição, preços inteiro e meia, prateleira e quantidade)
- Registro de **aluguéis** para clientes cadastrados, com pagamento por Pix ou dinheiro e cálculo automático de troco
- Controle de exemplares alugados e disponíveis, com registro de **devoluções**
- Possibilidade de alterar o nome da biblioteca pelo botão de lápis no topo

## Como usar

1. Clique em **Code > Download ZIP** nesta página e extraia a pasta.
2. Dê dois cliques em `index.html` (use Microsoft Edge ou Google Chrome).
3. Acesso inicial: usuário `admin` e senha `biblioteca123`.

Não precisa de internet, servidor ou instalação.

## Limitações atuais

- Os dados ficam salvos **no navegador do dispositivo** em que foram cadastrados e não são sincronizados entre computadores. Não limpe os dados do navegador se quiser preservar os cadastros.
- O login é simples e serve para separar a tela de entrada, não para proteger informações contra quem tem acesso ao computador.
- O sistema guarda dados pessoais (CPF, endereço, foto). Para uso real em uma instituição pública, é preciso observar a LGPD e proteger o acesso ao equipamento.

## Tecnologias

HTML, CSS e JavaScript.

## Sobre o projeto

Projeto desenvolvido como atividade de horas complementares da **Faculdade SENAI Félix Guisard**, curso de Análise e Desenvolvimento de Sistemas (4º semestre), com o objetivo de gerar impacto real na comunidade. Está à disposição do poder público municipal para uso, adaptação e implantação.

## Autores

- Lucas Kauan de Paula da Silva
- Lucas Azeredo Gonçalves
