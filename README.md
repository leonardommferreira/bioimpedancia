# Comparador de Bioimpedância

Aplicativo web mobile-first para comparar mês a mês a variação **absoluta em kg** de músculo esquelético e gordura corporal a partir do peso e dos percentuais do exame de bioimpedância.

## Como funciona

Para cada mês, informe:
- **Peso (kg)**
- **Gordura corporal (%)**
- **Músculo esquelético (%)**

O site calcula automaticamente:
- `Gordura (kg) = Peso × (% Gordura / 100)`
- `Músculo esquelético (kg) = Peso × (% Músculo / 100)`
- `Outros (kg) = Peso − Gordura − Músculo` (água, ossos, pele e órgãos)

E destaca diretamente a variação absoluta em quilos entre os dois meses (ex.: `+1,00 kg` de músculo e `-1,00 kg` de gordura).

## Recursos

- Feito para celular (teclado numérico decimal, aceita vírgula ou ponto)
- Botão **Novo mês** para mover o Mês Atual para o Mês Anterior em 1 toque
- Histórico salvo localmente no navegador (`localStorage`), sem envio de dados para servidores
- Botão para copiar ou compartilhar o resumo da evolução
