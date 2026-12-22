import type { Command, Material } from "../core/schema.ts";
const material = (key: string, name: string, qty: number): Material => ({
  key: "minecraft:" + key,
  name,
  qty,
});
const wood = material("oak_planks", "Tábuas de carvalho", 180),
  stone = material("stone", "Pedra", 64),
  stairs = material("oak_stairs", "Escadas de carvalho", 32),
  log = material("oak_log", "Tronco de carvalho", 24);
const steps = (n: number, ...names: string[]) =>
  names.map((name, i) => ({ name, done: i < n }));
export function examples(): Command[] {
  const supplies = [
    wood,
    stone,
    stairs,
    log,
    material("iron_ingot", "Barra de ferro", 44),
    material("stick", "Graveto", 64),
    material("glass", "Vidro", 128),
    material("wheat_seeds", "Sementes de trigo", 64),
  ];
  return [
    { type: "rename", name: "Vale dos Pinheiros" },
    {
      type: "container",
      value: { name: "Baú de madeira", location: "Oficina • 130, 64, -42" },
    },
    {
      type: "container",
      value: { name: "Baú de recursos", location: "Base • 124, 64, -38" },
    },
    ...supplies.map((m, i): Command => ({
      type: "item",
      value: {
        ...m,
        qty: [120, 80, 12, 30][i] ?? m.qty,
        containerId: [0, 2, 3].includes(i) ? 2 : 3,
        reserved: i === 6 ? 16 : 0,
        category: i < 4 || i === 6 ? "Blocos" : "Recursos",
        origin: "Manual",
      },
    })),
    {
      type: "goal",
      value: {
        name: "Preparar expedição",
        category: "Exploração",
        priority: "Média",
        description: "Explorar a serra",
        dependencies: [],
        tasks: steps(0, "Separar comida", "Fabricar tochas"),
        materials: [],
      },
    },
    {
      type: "goal",
      value: {
        name: "Melhorar armadura",
        category: "Armadura",
        priority: "Baixa",
        description: "",
        dependencies: [],
        tasks: steps(0, "Criar peitoral de ferro"),
        materials: [],
      },
    },
    {
      type: "goal",
      value: {
        name: "Construir uma plantação",
        category: "Fazenda",
        priority: "Média",
        description: "",
        dependencies: [],
        tasks: steps(
          1,
          "Escolher local",
          "Plantar trigo",
          "Cercar a plantação",
        ),
        materials: [{ ...supplies[7], qty: 32 }],
      },
    },
    {
      type: "project",
      value: {
        name: "Ponte de pedra",
        description: "Travessia do rio",
        x: 25,
        y: 7,
        z: 5,
        style: "Rústico",
        materials: [{ ...stone, qty: 120 }],
        tasks: steps(0, "Marcar as margens", "Erguer os arcos"),
      },
    },
    {
      type: "project",
      value: {
        name: "Torre de vigia",
        description: "Entrada norte",
        x: 9,
        y: 24,
        z: 9,
        style: "Medieval",
        materials: [{ ...log, qty: 48 }],
        tasks: steps(
          1,
          "Preparar terreno",
          "Erguer pilares",
          "Montar escada",
          "Instalar tochas",
        ),
      },
    },
    {
      type: "goal",
      value: {
        name: "Conseguir uma picareta de ferro",
        category: "Ferramentas",
        priority: "Alta",
        description: "Preparar para mineração",
        dependencies: [],
        tasks: steps(
          1,
          "Minerar ferro",
          "Fundir 3 barras de ferro",
          "Fabricar picareta de ferro",
        ),
        materials: [
          { ...supplies[4], qty: 3 },
          { ...supplies[5], qty: 2 },
        ],
      },
    },
    {
      type: "project",
      value: {
        name: "Casa medieval",
        description: "Base principal do vale",
        x: 16,
        y: 12,
        z: 20,
        style: "Medieval",
        materials: [wood, stone, stairs, log],
        tasks: steps(
          3,
          "Terreno",
          "Fundação",
          "Paredes",
          "Finalizar o telhado",
          "Decorar a casa",
        ),
      },
    },
  ];
}
