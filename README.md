# Secretaria Escolar — C.E.T.R.G. Anexo II (Brejinho)

Código-fonte do site de consulta da secretaria: lista de estudantes, ficha individual e emissão de certificado.

**Este repositório não contém dados de estudantes.** Eles ficam somente no computador da escola
e são protegidos pela LGPD. Nunca os adicione ao Git.

## Gerar o site

Com os dados locais presentes (`alunos_3a_serie_2017_2026.csv` e a pasta `fichas/`):

```
node site_secretaria/gerar_site.js              # versão sem senha, uso local
node site_secretaria/gerar_site.js --proteger   # versão cifrada com senha
```
