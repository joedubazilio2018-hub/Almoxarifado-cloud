// Categorias dos modelos de carrinho e itens de compra.
// Gerado a partir da planilha "Modelos_para_classificar.xlsx" classificada por você.
// Para mudar a categoria de um modelo, edite a linha dele. Para incluir um modelo novo, acrescente uma linha.

export const CATEGORIAS = {
  comum:    { label: 'Comum',    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  carga:    { label: 'Carga',    cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  especial: { label: 'Especial', cls: 'bg-orange-50 text-orange-700 border-orange-200' },
  compras:  { label: 'Compras',  cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  nao_classificado: { label: 'Não classificado', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

// Código do modelo -> categoria (inclui os códigos alternativos que aparecem nos pedidos)
const POR_CODIGO = {
  '101': 'comum', // CARRINHO 50L Z CC
  '102': 'comum', // CARRINHO 80L CESTO DUPLO Z CC
  '103': 'comum', // CARRINHO 140L CESTO DUPLO Z CC
  '107': 'comum', // CARRINHO 80L Z CC
  '108': 'especial', // CARRINHO PET 80L Z CC BAND. ZINC.
  '110': 'comum', // CARRINHO 130L Z CC
  '111': 'comum', // CARRINHO 130L Z CC PBB
  '114': 'comum', // CARRINHO 160L Z CC
  '115': 'comum', // CARRINHO 160L Z CC PBB
  '116': 'comum', // CARRINHO 180L Z CC
  '118': 'comum', // CARRINHO 210L Z CC
  '121': 'carga', // CARRO PLATAFORMA 350 KG Z (mesmo modelo do 246)
  '122': 'carga', // CARRO ABASTECEDOR FECHADO 200 KG Z CC (mesmo modelo do 272)
  '123': 'carga', // CARRO ABASTECEDOR FECHADO 350 KG Z CC (mesmo modelo do 273)
  '125': 'especial', // CARRO TRANSPORTE 400 KG Z (mesmo modelo do 233)
  '127': 'comum', // CARRO TARTARUGA P/ 4 CAIXAS Z (mesmo modelo do 260)
  '130': 'carga', // CARRO ABAST. CESTO ALTO 200 KG Z CC (mesmo modelo do 276)
  '131': 'carga', // PE CARRO ABASTECIMENTO BAND. TRIPLA Z (mesmo modelo do 664)
  '134': 'especial', // CARRO ARMAZEM 135 CM 400 KG Z (mesmo modelo do 222)
  '135': 'carga', // CARRO ABAST. FRIGOR. Z CC CUBA PLAST. (mesmo modelo do 280)
  '136': 'especial', // CARRO ABAST. FRIGOR. INOX CUBA PLAST. (mesmo modelo do 281)
  '145': 'especial', // CARRINHO BABY CAR Z CC TRACAMP
  '147': 'especial', // CARRINHO PRANCHA 250KG Z CC
  '148': 'comum', // CARRINHO 200L BASIC Z CC QD - CABO AZUL
  '149': 'especial', // CARRINHO PCD Z CC
  '155': 'comum', // CARRINHO 200L PADRAO ZV CC QD
  '156': 'comum', // CARRINHO 200L PREMIUM Z CC QD
  '159': 'especial', // CARRINHO PCD 3 RODAS Z CC
  '160': 'comum', // CARRINHO 160L Z CC
  '207': 'especial', // CESTA ARAMADA 40L C/ RODAS Z
  '208': 'especial', // CESTA ARAMADA 14L Z
  '210': 'especial', // CESTA 30L C/ RODAS PLAST. PRETO
  '211': 'comum', // CESTA 16L (ALÇA METAL) PLAST. AZUL
  '212': 'comum', // CESTA 16L (ALÇA PLAST) PLAST. PRETO
  '220': 'especial', // CARRO ARMAZEM 125 CM 300 KG Z
  '222': 'especial', // CARRO ARMAZEM 135 CM 400 KG Z
  '223': 'especial', // CARRO ARMAZEM 165 CM 400 KG Z
  '230': 'especial', // CARRO TRANSPORTE DE BAGAGEM Z CC
  '233': 'especial', // CARRO TRANSPORTE 400 KG Z
  '234': 'especial', // CARRO PARA PACOTES 130 KG Z
  '235': 'especial', // CARRO PARA PACOTES 400 KG Z
  '236': 'especial', // CARRO ETIQUETADOR 200 KG Z
  '240': 'carga', // CARRO PLATAFORMA 450 KG Z
  '241': 'carga', // CARRO PLATAFORMA 450 KG Z
  '242': 'carga', // CARRO PLATAFORMA 600 KG C/ 2 GRADES Z
  '245': 'carga', // CARRO PLATAFORMA 900 KG C/ 4 GRADES Z
  '246': 'carga', // CARRO PLATAFORMA 350 KG Z
  '260': 'comum', // CARRO TARTARUGA P/ 4 CAIXAS Z
  '262': 'especial', // CARRO TARTARUGA ESPEC. P/ TAMBOR Z
  '270': 'especial', // CARRO ABAST. PRANCHA 500KG ZV
  '271': 'comum', // CARRO ABASTECEDOR 200L REFORÇADO ZV
  '272': 'carga', // CARRO ABASTECEDOR FECHADO 200 KG Z CC
  '273': 'carga', // CARRO ABASTECEDOR FECHADO 350 KG Z CC
  '276': 'carga', // CARRO ABAST. CESTO ALTO 200 KG Z CC
  '277': 'carga', // CARRO ABASTECEDOR C/ ESCADA Z
  '280': 'carga', // CARRO ABAST. FRIGOR. Z CC CUBA PLAST.
  '281': 'especial', // CARRO ABAST. FRIGOR. INOX CUBA PLAST.
  '283': 'carga', // CARRO ABASTECEDOR FECHADO 300 KG Z C/ MESA DE APOIO
  '308': 'especial', // DISPLAY LATERAL P/ OVOS - 3 CESTOS Z
  '313': 'especial', // DISPLAY EXP. HORTIFRUTI P/ 4 CAIXAS Z
  '314': 'especial', // DISPLAY EXP. HORTIFRUTI P/ 8 CAIXAS Z
  '315': 'especial', // DISPLAY EXPOSITOR DE FRUTAS E OVOS Z
  '319': 'especial', // EXPOSITOR DIGITAL 4 PRATELEIRAS FIXO P
  '320': 'especial', // EXPOSITOR DIGITAL ROLTAINER 4 PRATEL. P
  '321': 'especial', // EXPOSITOR DIGITAL 5 PRATELEIRAS FIXO P
  '322': 'especial', // EXPOSITOR DIGITAL ROLTAINER 5 PRATEL. P C/ RODIZIO
  '323': 'especial', // EXPOSITOR CESTO DE TRAVESSEIROS FIXO P
  '324': 'especial', // TORRE CENTRAL DE TRAVESSEIROS FIXO P
  '325': 'especial', // EXPOSITOR ROLTAINER P/ MANTA P C/ RODIZIO
  '326': 'especial', // EXPOSITOR ROLTAINER P/ PAES P C/RODIZIO PRATEL. EM CHAPA
  '360': 'comum', // SUPORTE P/ 20 CESTAS PLAST. Z
  '361': 'comum', // SUPORTE P/ 40 CESTAS PLAST. Z
  '401': 'especial', // CONTAINER TUB. EMPIL. C/ PORT 600 KG Z
  '403': 'especial', // CONTAINER P/ CEREAIS 1000 KG Z
  '420': 'comum', // SUPORTE P/ 40 CESTAS PLAST. Z (mesmo modelo do 361)
  '421': 'comum', // SUPORTE P/ 20 CESTAS PLAST. Z (mesmo modelo do 360)
  '451': 'especial', // GAIOLA ARAMADA HORTIFRUTI (MELANCIA) Z
  '455': 'especial', // GAIOLA ARAMADA PLASTICO/PAPELAO P C/ 2 PRATELEIRAS
  '506': 'especial', // ROLTAINER ABERTO 250 KG Z
  '508': 'especial', // ROLTAINER C/ 2 PORTINHOLAS P
  '509': 'especial', // ROLTAINER P/ CEREAIS COM RODAS Z
  '510': 'especial', // ROLTAINER ABERTO C/ DIVISORIA Z
  '511': 'especial', // ROLTAINER ABERTO 350 KG Z
  '554': 'especial', // RACK ARAMADO 800KG Z
  '600': 'comum', // ESCADA 3 DEGRAUS (C/ DUAS RODAS) Z
  '604': 'especial', // ESCADA 1,90M FREIO NA RODA (NR12) P
  '605': 'especial', // ESCADA 1,90 M FREIO DINAMICO (NR12) P
  '609': 'comum', // ESCADA PLATAFORMA 4 DEGRAUS ALUMINIO 2,10 M
  '630': 'especial', // PE CARRO PICKING Z
  '638': 'especial', // PE CARRO PICKING P/ 6 CAIXAS Z
  '660': 'comum', // PE CARRINHO 180L 3 CESTOS Z CA
  '661': 'especial', // PE CASA PET Z BAND. INOX
  '663': 'especial', // PE CESTO BEACH TENNIS P
  '664': 'carga', // PE CARRO ABASTECIMENTO BAND. TRIPLA Z
  '666': 'especial', // PE DISPLAY P/ OFERTAS C/ 6 CESTOS P
  '669': 'especial', // PE CARRO ABASTECEDOR PICKING P
  '670': 'especial', // PE CARRO ABASTECEDOR PICKING P
  '680': 'especial', // PE TECNAL - BAND. TE 381-2-21
  '681': 'especial', // PE TECNAL - PRATEL.TE 371-34 1L-04 Z
  '682': 'especial', // PE TECNAL - PRATEL.TE 371-34 1L-05
  '683': 'especial', // PE TECNAL - BAND. TE-371-402-22-VER Z
};

// Itens que vêm SEM código no pedido: vale se a descrição COMEÇA com o texto abaixo (sem acento/maiúscula/pontuação)
const POR_NOME = [
  ['ASSENTO BABY QUER BURIGOTTO', 'compras'],
  ['CARTAO TRAVA CARRINHO CONDOMINIO', 'compras'],
  ['CARTAO TRAVA CARRINHO CONDOMINIO - ARTE CARTÃO: TORRE A - AP 303', 'compras'],
  ['CARTAO TRAVA CARRINHO CONDOMINIO - PERSONALIZADO T2 078 / T2 197 / T1 105 - CONDOMÍNIO PLAZA MAYOR', 'compras'],
  ['CARTAO TRAVA PERSONALIZADO CONDOMINIO', 'compras'],
  ['CARTAO TRAVA PERSONALIZADO CONDOMINIO - T1 036 / T1 036 / T1 135 / T1 177 / T1 194 / T2 046', 'compras'],
  ['CINTO DE SEGURANÇA BABY QUER BURIGOTTO', 'compras'],
  ['CONJUNTO ASSENTO C/ ESTOFADO E CINTO PCD', 'compras'],
  ['CUBA 180 LT PLASTICA', 'compras'],
  ['ESTOFADO BABY QUER BURIGOTTO CORANO', 'compras'],
  ['ESTOFADO BABY QUER BURIGOTTO CORANO ESTAMPADO', 'compras'],
  ['ESTOFADO BABY QUER HERCULES CORANO', 'compras'],
  ['GARFO GIRATORIO 6" X 1.7/8" C/ PLACA 130 X110MM', 'compras'],
  ['GARFO GIRATORIO 6" X 2" C/ PLACA', 'compras'],
  ['HASTE P/ CARRINHO BRINQUEDO CINZA', 'compras'],
  ['HASTE P/ CARRINHO BRINQUEDO VERMELHA', 'compras'],
  ['PARAFUSO SEXT 1/2" X 3.1/2" UNC ZINCADO', 'compras'],
  ['PORCA SEXT PARLOCK 1/2" G2 ZINCADA', 'compras'],
  ['PROTETOR DE CABO 16 X 30 PP VERDE', 'compras'],
  ['PROTETOR DESCART. BABY QUER BURIGOTTO PCT 50', 'compras'],
  ['PROTETOR DESCARTÁVEL BABY QUER MOD. BURIGOTTO', 'compras'],
  ['PROTETOR DESCARTÁVEL BABY QUER MOD. HÉRCULES', 'compras'],
  ['RODA RETA 5" X 2" PVC 85 SH A NUCLEO PP ROL. DE ESFERAS', 'compras'],
  ['RODA ROUND 4" PVC 85 SH A INJETADA ROL. DE ESFERAS', 'compras'],
  ['RODA ROUND 5" PVC 85 SH A INJETADA ROL. DE ESFERAS', 'compras'],
  ['RODA ROUND 5" X 2" PVC 85 SH A INJETADA ROL. DE ESFERAS', 'compras'],
  ['RODA ROUND 6" PVC INJETADA CARGA ROL. DE ESFERAS', 'compras'],
  ['RODIZIO FIXO FMX 102 ACE', 'compras'],
  ['RODIZIO FIXO FMX 82 PE', 'compras'],
  ['RODIZIO FIXO RETA 6" X 2" FoFo HB 160 - 700KG ROL. ESFERAS', 'compras'],
  ['RODIZIO FIXO RETA 6" X 2" PU 90 SH A NUCLEO FoFo ROL. ESFERAS C/ PLACA', 'compras'],
  ['RODIZIO FIXO RETA 6" X 2" PVC 85 SH A NUCLEO PP ROL. ESFERAS C/ PLACA 130 X 110MM', 'compras'],
  ['RODIZIO FIXO ROUND 6" X 2" PVC 85 SH A NUCLEO PP ROL. ESFERAS CARGA INJETADO', 'compras'],
  ['RODIZIO FIXO ROUND 8" X 1.5/8" PU 90SH A NUCLEO PP ECO ROL. ESFERAS C/ PLACA', 'compras'],
  ['RODIZIO GIRAT. FREIO 2" X 3/4" PU 90 SH A NUCLEO ZAMAK', 'compras'],
  ['RODIZIO GIRAT. FREIO G RETA 4" X 1.1/4" FP BORRACHA TERMOPLAS. 80 SH A C/ PLACA 105 X 80', 'compras'],
  ['RODIZIO GIRAT. FREIO G RETA 5" X 1.1/4" FP PVC 85 SH A NUCLEO PP C/ PLACA 105 X 80 L', 'compras'],
  ['RODIZIO GIRAT. FREIO G RETA 6" X 1.1/2" PU 90 SH A NUCLEO FoFo ROL. ESFERAS C/ PLACA', 'compras'],
  ['RODIZIO GIRAT. FREIO PD RETA 6"X 2" PU 90 SHA NUCLEO FoFo ROL. ESFERAS C/ PLACA', 'compras'],
  ['RODIZIO GIRAT. FREIO RETA 3" X 1.1/4" FP PU 90 SH A NUCLEO FoFo ROL. ESFERAS C/ PLACA', 'compras'],
  ['RODIZIO GIRAT. FREIO ROUND 8" X 1.5/8" PU 90 SH A NUCLEO PP ECO ROL. ESFERAS C/ PLACA', 'compras'],
  ['RODIZIO GIRAT. RETA 2" X 3/4" PU 90 SH A NUCLEO ZAMAK', 'compras'],
  ['RODIZIO GIRAT. RETA 5" X 2" PVC 85 SH A NUCLEO PP ROL. ESFERAS C/ PLACA 140 X 110MM', 'compras'],
  ['RODIZIO GIRAT. RETA 6" X 2" PVC 85 SH A NUCLEO PP ROL. ESFERAS C/ PLACA 130 X 110MM', 'compras'],
  ['RODIZIO GIRAT. ROUND 4" X 1.1/2" PVC ECO 85 SH A NUCLEO PP ROL.ESFERAS C/PLACA 130 X 110m', 'compras'],
  ['RODIZIO GIRAT. ROUND 6" X 2" PVC 85 SH A NUCLEO PP ROL. ESFERAS CARGA INJETADO', 'compras'],
  ['RODIZIO GIRATORIO GMX 102 ACE FPD BG', 'compras'],
  ['RODIZIO GIRATORIO GMX 82 PE FPD', 'compras'],
  ['SUPORTE ZINCADO PARA ASSENTO BABY QUER', 'compras'],
  ['TRAVA P/ CARTAO TRAVA CONDOMINIO', 'compras'],
];

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const POR_NOME_NORM = POR_NOME.map(([n, c]) => [norm(n), c]);

// Todos os números no início da descrição: "121 - 246 - CARRO PLATAFORMA" -> ['121', '246']
function codigosDaDescricao(descricao) {
  const m = String(descricao || '').match(/^\s*((?:\d+\s*[-–—]\s*)+)/);
  return m ? (m[1].match(/\d+/g) || []) : [];
}

// Devolve 'comum' | 'carga' | 'especial' | 'compras' | 'nao_classificado'
export function categoriaDoItem(item) {
  const candidatos = [String(item?.codigo ?? '').trim(), ...codigosDaDescricao(item?.descricao)].filter(Boolean);
  for (const c of candidatos) if (POR_CODIGO[c]) return POR_CODIGO[c];
  const d = norm(item?.descricao);
  if (d) for (const [n, c] of POR_NOME_NORM) if (d.startsWith(n)) return c;
  return 'nao_classificado';
}
