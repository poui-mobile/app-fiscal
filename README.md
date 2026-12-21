# app-fiscal

Frontend da Gestão Fiscal (NFS-e Nacional), feito com **Angular 22 + PO UI** (`@po-ui/ng-components` e `@po-ui/style`).

O backend TypeScript (Hono + Supabase + integração com as APIs do Padrão Nacional da NFS-e) fica no repositório `app-fiscal-api`.

## Telas

- `/emitidas` Notas de Serviço / Emitidas: listagem paginada com Primeira, Anterior, Ir até a página, Próxima e Última, busca, filtro por data inicial e final de emissão, ordenação por emissão e número ou só pelo número, resumo e ações de emitir, imprimir DANFSE, cancelar e excluir rascunho. A listagem mostra somente as notas do ambiente selecionado. O botão Carregar Api lê as notas emitidas desse ambiente e insere as que ainda não estão na tabela. A visualização mostra o XML de transmissão, o XML de retorno e o erro da transmissão. A DANFSE de nota cancelada é gerada com situação cancelada. A rota `/` redireciona para `/emitidas`.
- `/recebidas` Notas de Serviço / Recebidas: consulta no ADN, com o certificado ativo, as NFS-e em que o titular do certificado é o tomador. A tela mostra prestador, valor, situação e o XML da nota, com filtro por data de emissão e as mesmas opções de ordenação.
- `/clientes` Clientes: cadastro paginado com CEP, logradouro, número, bairro e município.
- `/nova` Nova Nota: lookup de cliente e dos municípios do tomador e do prestador. Ao selecionar o cliente, o endereço é preenchido.
- `/configuracao` Configuração NFS-e: alternância entre Homologação (produção restrita) e Produção, com confirmação obrigatória para produção.

## Como rodar

1. Suba o backend `app-fiscal-api` na porta 4732 (`npm install && npm run dev`).
2. Neste repositório:

```bash
npm install
npx ng serve --host 127.0.0.1 --port 4731
```

As chamadas para `/api/*` são redirecionadas ao backend pelo `proxy.conf.json`.

## Build

```bash
npm run build
```

## MCP do PO UI

O arquivo `.cursor/mcp.json` configura o servidor MCP oficial do PO UI (`npx -y @po-ui/mcp`).
