# Avaliar a mochila clássica

Execute `npm.cmd run evaluate` na raiz após colocar nesta pasta uma imagem PNG ou JPEG autorizada da mochila com barra rápida e um JSON por captura. Também é possível usar `npm.cmd run evaluate -- C:\amostras`. O Chrome instalado executa o leitor local com o catálogo padrão e sem referências pessoais. A pasta ignora amostras no Git.

Exemplo de anotação para dois espaços ocupados, contando da esquerda para a direita e de cima para baixo, de 1 a 36. A barra começa em 28.

```json
{
  "image": "mochila.jpg",
  "slots": [
    {"position": 28, "key": "minecraft:poppy"},
    {"position": 29, "key": "minecraft:dirt", "qty": 2}
  ]
}
```

Inclua todas as posições ocupadas. Omita qty quando o número não estiver visível. Compare as versões com os mesmos arquivos e reserve outros quadros para validação independente.

- accuracy mede o ID sugerido por posição ocupada, inclusive sugestões em dúvida. Falhas de grade contam como erros.
- quantityAccuracy mede a quantidade nas posições anotadas com qty.
- confidentError divide os IDs reconhecidos incorretamente, incluindo falsos itens em espaços vazios, pelo total classificado como reconhecido. Sem reconhecimentos, a taxa fica indefinida.
- extra conta detecções em espaços vazios e missingGrid conta quadros sem grade confiável.
