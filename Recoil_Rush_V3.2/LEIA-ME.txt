RECOIL RUSH  •  3.2 • Versão local para Windows

1. Extraia o ZIP em uma pasta própria. Mantenha o projeto anterior como backup.
2. Instale Python 3.22 ou 3.23 com o launcher py ou Python no PATH.
3. Encerre o servidor antigo (Ctrl+C) e execute Iniciar.bat.
   A primeira instalação precisa de internet. Aguarde o navegador abrir.
   Se ele não abrir, abra index.html depois que o servidor iniciar.
4. Mantenha o terminal aberto. Clique em Criar fases > Criar conta.
   Digite usuário, senha e confirmação. Nos próximos acessos, clique em Entrar.
5. Para encerrar o servidor, use Ctrl+C no terminal.

Para iniciar manualmente na pasta do projeto com um ambiente virtual ativo
python -m pip install -r requirements.txt
python iniciar.py

ATUALIZAÇÃO PARA A 3.2 — faça antes do primeiro uso
• Feche o servidor antigo e mantenha um backup da pasta original.
• Para manter suas contas, copie backend/recoil_rush.db da versão anterior para a pasta
  backend da 3.2 antes de iniciar. Não substitua um banco que já tenha dados.
• Sem esse arquivo, a primeira execução cria um banco vazio. Com o arquivo,
  o sistema cria a tabela levels sem apagar users. Use Entrar se já tiver conta.
• Somente para versões até a 2.1, com fases locais. Na 2.1, no navegador e caminho
  originais, exporte cada uma em JSON. Na 3.2, entre na conta desejada,
  clique em Construtor de Fases > Importar JSON, escolha o arquivo e clique
  em Salvar. Confirme em Minhas Fases. A versão 2.2 não apaga o acervo antigo.
• As sessões expiram em 12 horas ou quando o servidor é encerrado.
  Salve antes de sair ou trocar de conta. O logout limpa o editor.
• O banco é local. Ao mudar de computador, leve a pasta inteira com o banco,
  após encerrar o servidor. Deixe a pasta .venv de fora e use Iniciar.bat.
  Não compartilhe o banco com terceiros.

DEMONSTRAÇÃO PARA A BANCA
1. Entre com a conta A, importe uma fase jogável, dê um nome e salve.
2. Em Minhas Fases, duplique a fase, renomeie a cópia e apague apenas a cópia.
3. Saia, crie uma conta B e mostre que a fase de A não aparece.
4. Volte à conta A, abra o mapa salvo e clique em Jogar.

Como explicar o banco
Um usuário pode criar várias fases. Cada linha de levels aponta para um usuário
por meio da chave estrangeira owner_id, que referencia users.id. A coluna data
guarda o mapa em JSON, incluindo nome, dimensões e objetos. O servidor obtém a
identidade pela sessão e filtra as operações por proprietário. O CRUD permite
criar, consultar, atualizar e excluir as fases. Duplicar cria uma nova linha.

Objetivos na versão 2.7
Escolha coletar todas as moedas, derrotar todos os inimigos ou ambos.
Em Ambos, coloque pelo menos uma moeda e um inimigo. A ordem é livre.
Coloque o jogador, pelo menos um objeto do tipo escolhido e uma saída.
Você pode salvar um rascunho incompleto. Para vencer, cumpra o objetivo e
toque na porta verde. Fases antigas sem objetivo e sem saída continuam
jogáveis em modo livre. Adicione uma saída e salve para atualizá-las.

A fase inicial Vale do Impulso abre no botão Jogo, sem exigir login.
Para editar uma cópia, use Importar JSON no construtor e escolha
Vale_do_Impulso.json. A cópia vem sem dicas fixas para permitir alterações.

Campanha 3.0
Selecione uma fase no menu inicial ou na pausa. Cada botão inicia a fase do começo.
Depois de atravessar a saída, clique na mensagem para avançar.
Todas as fases ficam disponíveis sem login. Entre antes de jogar para salvar as conclusões.
Na pasta Campanha estão cópias editáveis das três fases para importar no construtor.

VERSÃO 3.2
Para manter seus dados, com o servidor desligado, copie o arquivo
backend/recoil_rush.db antigo para a mesma pasta desta versão antes de iniciar.
O menu, a campanha e o áudio funcionam abrindo index.html. Use Iniciar.bat para
ter acesso às contas e fases. O som começa na primeira interação. Ajuste os
volumes no menu Configurações. As preferências ficam no navegador.

Versão 3.2
Entre pelo menu principal antes de jogar para salvar as fases concluídas,
o melhor tempo e o menor número de mortes de cada fase da campanha.
O tempo conta a simulação ativa da fase, incluindo tentativas após morrer.
R reinicia sem contar uma morte. Repetir a fase pelo menu inicia outra partida.
Como visitante, as marcas são temporárias. O jogo não cria pontos de salvamento
no meio de uma fase. Todas as fases permanecem acessíveis.
O editor mantém até 50 alterações na memória da fase atual. Use Ctrl+Z e
Ctrl+Y para desfazer e refazer. Clique em Salvar para gravar o resultado.
Use E ou arraste o botão direito para apagar. Esc cancela a ferramenta atual.
A fonte preferencial é Comic Sans MS. Na ausência dela, o jogo usa Comic Neue
incluída em assets/fonts com sua licença.
