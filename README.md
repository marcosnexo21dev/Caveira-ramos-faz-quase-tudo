# Caveira Pronta Resposta

Site da central de atendimento, com catálogo de serviços, consulta de cobertura, diagnóstico e formulários de contato.

## Abrir a versão pronta

No Windows, extraia o ZIP e clique duas vezes em **Abrir site.cmd**. É necessário ter Node.js instalado. Em outros sistemas, execute `node preview.mjs` e abra o endereço mostrado no terminal. A prévia reutiliza o mesmo endereço local para que a última proposta possa ser reaberta, editada ou apagada neste navegador.

## Executar o código-fonte

Na pasta do projeto, com Node.js 22.18 ou superior, use o Prompt de Comando do Windows ou o terminal do seu sistema. Ao extrair uma cópia nova, instale as dependências uma vez com `npm install`.

Para iniciar o site:

```sh
npm run dev
```

O navegador abre automaticamente. O endereço padrão é `http://127.0.0.1:3000/`. Se a porta estiver ocupada, use o endereço exibido no terminal. Mantenha o terminal aberto enquanto desenvolve e use Ctrl+C para encerrar.

No PowerShell, se a política de scripts bloquear `npm.ps1`, use `npm.cmd run dev`. Para instalar dependências nesse terminal, use `npm.cmd install`.

Para verificar os testes, use `npm test`. Para gerar os arquivos de publicação, use `npm run build`. A pasta `dist` pode ser servida em uma hospedagem estática com redirecionamento das rotas do site para `index.html`.

Os formulários preparam mensagens no navegador. O visitante confirma o envio no WhatsApp ou em seu aplicativo de e-mail.

A cena original de escolta do projeto abre automaticamente ao se aproximar da seção. Com a preferência de movimento reduzido, o percurso aparece pausado e pode ser retomado nos controles. Ao compilar com a dependência Three.js instalada, o 3D é incluído na versão pronta. Uma compilação sem a dependência local usa a mesma biblioteca via internet e exige conexão para a simulação.
