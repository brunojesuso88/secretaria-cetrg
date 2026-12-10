# Secretaria Escolar — C.E.T.R.G. Anexo II (Brejinho)

Código-fonte do site de consulta da secretaria: lista de estudantes, ficha individual e emissão de certificado.

Os dados de estudantes são protegidos pela LGPD. A única forma em que podem entrar neste repositório é
**cifrada**, em `docs/index.html`, gerado por `--publicar`. Nunca adicione fichas, CSV ou o HTML sem senha.

## Gerar o site

Com os dados locais presentes (`alunos_3a_serie_2017_2026.csv` e a pasta `fichas/`):

```
node site_secretaria/gerar_site.js              # versão sem senha, uso local
node site_secretaria/gerar_site.js --proteger   # versão cifrada com senha
node site_secretaria/gerar_site.js --publicar   # cifra e publica em docs/ (GitHub Pages)
```

## Atualizar os dados

No computador da secretaria (Chrome com a extensão OpenCLI, Node e Git), dois cliques em `Atualizar dados.bat`.
Ele apenas lê o SIAEP, atualiza as turmas de 3ª série do ano atual e pergunta se deve publicar.
