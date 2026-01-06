let dados = JSON.parse(localStorage.getItem("dados")) || [];
const formatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL'
});

const PRECOS = {
  "Nenhum": 0,
  "Simples": 40,
  "Combinado": 70
};

function atualizarPreco() {
  const servico = document.getElementById("tipo-servico").value;
  const qtdSimples = parseInt(document.getElementById("qtd-simples").value) || 0;
  const qtdCombinado = parseInt(document.getElementById("qtd-combinado").value) || 0;
  
  let valorAluno = PRECOS[servico];

  // Proteção: Se não encontrar o preço direto, tenta identificar pelo nome (caso o HTML tenha mudado)
  if (valorAluno === undefined) {
    if (servico.includes("Simples")) valorAluno = PRECOS["Simples"];
    else if (servico.includes("Combinado")) valorAluno = PRECOS["Combinado"];
    else valorAluno = 0;
  }

  const valorExtras = (qtdSimples * PRECOS["Simples"]) + (qtdCombinado * PRECOS["Combinado"]);
  
  document.getElementById("valor").value = valorAluno + valorExtras;
}

function salvar() {
  const data = document.getElementById("data").value;
  const nome = document.getElementById("nome-aluno").value;
  const qtdAcompanhantes = document.getElementById("qtd-acompanhantes").value;
  const faculdade = document.getElementById("faculdade").value;
  const servico = document.getElementById("tipo-servico").value;
  const qtdSimples = document.getElementById("qtd-simples").value;
  const qtdCombinado = document.getElementById("qtd-combinado").value;
  const valor = parseFloat(document.getElementById("valor").value);
  const tipo = "entrada";

  if (!data || !nome || !faculdade || isNaN(valor)) {
    alert("Preencha todos os campos");
    return;
  }

  let descricao = `${nome}`;
  if (qtdAcompanhantes && parseInt(qtdAcompanhantes) > 0) {
    descricao += ` + ${qtdAcompanhantes} Acomp.`;
  }
  descricao += ` - ${faculdade} (${servico}`;
  
  let extras = [];
  if (qtdSimples && parseInt(qtdSimples) > 0) extras.push(`${qtdSimples} Simples`);
  if (qtdCombinado && parseInt(qtdCombinado) > 0) extras.push(`${qtdCombinado} Combinado`);

  if (extras.length > 0) {
    descricao += ` + ${extras.join(", ")}`;
  }
  descricao += `)`;

  dados.push({ data, descricao, valor, tipo });
  localStorage.setItem("dados", JSON.stringify(dados));

  document.getElementById("nome-aluno").value = "";
  document.getElementById("qtd-acompanhantes").value = "";
  document.getElementById("qtd-simples").value = "";
  document.getElementById("qtd-combinado").value = "";
  document.getElementById("faculdade").value = "";

  // Garante que a data volte para hoje após salvar
  const hoje = new Date();
  const dataLocal = new Date(hoje.getTime() - (hoje.getTimezoneOffset() * 60000));
  document.getElementById("data").value = dataLocal.toISOString().split('T')[0];

  atualizarPreco();

  render();
  gerarRelatorio();
  atualizarGrafico();
}

function render() {
  const lista = document.getElementById("lista");
  lista.innerHTML = "";

  let entradas = 0;
  let saidas = 0;

  dados.forEach((d, i) => {
    if (d.tipo === "entrada") entradas += d.valor;

    // Formatação da data para PT-BR
    const dataFormatada = new Date(d.data + 'T00:00:00').toLocaleDateString('pt-BR');

    const li = document.createElement("li");
    li.className = d.tipo;
    
    // Cabeçalho do item (Data e Valor)
    const divHeader = document.createElement('div');
    divHeader.className = 'li-header';
    divHeader.innerHTML = `<span>📅 ${dataFormatada}</span> <strong>${formatter.format(d.valor)}</strong>`;

    // Corpo do item (Descrição)
    const divBody = document.createElement('div');
    divBody.className = 'li-body';
    divBody.textContent = d.descricao;

    // Botão de excluir
    const btnDelete = document.createElement('button');
    btnDelete.textContent = "Excluir";
    btnDelete.className = "btn-delete";
    btnDelete.onclick = () => remover(i);

    li.append(divHeader, divBody, btnDelete);
    lista.appendChild(li);
  });

  saidas = entradas * 0.20;

  document.getElementById("entradas").innerText = formatter.format(entradas);
  document.getElementById("saidas").innerText = formatter.format(saidas);
  document.getElementById("saldo").innerText = formatter.format(entradas - saidas);
  calcularRelatorioFinanceiro();
}

function remover(index) {
  if (confirm("Tem certeza que deseja excluir este item?")) {
    dados.splice(index, 1);
    localStorage.setItem("dados", JSON.stringify(dados));
    render();
    atualizarGrafico();
  }
}

function gerarRelatorio() {
  const mesInput = document.getElementById("mes-relatorio").value;
  const listaRelatorio = document.getElementById("lista-relatorio");
  listaRelatorio.innerHTML = "";

  if (!mesInput) return;

  const totais = {};

  dados.forEach(d => {
    // Filtra pelo mês selecionado (d.data é YYYY-MM-DD, mesInput é YYYY-MM)
    if (!d.data.startsWith(mesInput)) return;
    if (d.tipo !== "entrada") return;

    // Extrai o nome da faculdade da string: "Nome - Faculdade (Servico)"
    let faculdade = "Outros";
    const fim = d.descricao.lastIndexOf(" (");

    if (fim !== -1) {
      const prefixo = d.descricao.substring(0, fim);
      const ultimoHifen = prefixo.lastIndexOf(" - ");
      if (ultimoHifen !== -1) {
        faculdade = prefixo.substring(ultimoHifen + 3).trim();
      }
    }

    const key = faculdade.toUpperCase();
    if (!totais[key]) {
      totais[key] = { nome: faculdade, valor: 0, simples: 0, combinado: 0 };
    }
    totais[key].valor += d.valor;

    // Contagem de serviços (Simples vs Combinado)
    if (fim !== -1) {
      const conteudo = d.descricao.substring(fim + 2, d.descricao.length - 1);
      const partes = conteudo.split(" + ");
      const principal = partes[0]; // "Simples" ou "Combinado"

      if (principal === "Simples") totais[key].simples++;
      if (principal === "Combinado") totais[key].combinado++;

      // Extras: "2 Simples, 1 Combinado"
      if (partes[1]) {
        const extras = partes[1].split(", ");
        extras.forEach(e => {
          const [qtd, tipo] = e.split(" ");
          const n = parseInt(qtd) || 0;
          if (tipo === "Simples") totais[key].simples += n;
          if (tipo === "Combinado") totais[key].combinado += n;
        });
      }
    }
  });

  const keys = Object.keys(totais).sort();
  
  if (keys.length === 0) {
    listaRelatorio.innerHTML = "<li style='text-align:center; color:#64748b'>Nenhum registro neste mês.</li>";
    return;
  }

  keys.forEach(k => {
    const t = totais[k];
    const li = document.createElement("li");
    li.innerHTML = `
      <div class="li-header">
        <strong>🏫 ${t.nome}</strong>
        <span>${formatter.format(t.valor)}</span>
      </div>
      <div class="li-body" style="font-size: 0.9rem; font-weight: normal; color: #64748b;">
        Simples: <b>${t.simples}</b> | Combinado: <b>${t.combinado}</b>
      </div>
    `;
    listaRelatorio.appendChild(li);
  });
}

function atualizarInputRelatorio() {
  const tipo = document.getElementById("tipo-relatorio-financeiro").value;
  document.getElementById("relatorio-data").style.display = tipo === "diario" ? "block" : "none";
  document.getElementById("relatorio-mes").style.display = tipo === "mensal" ? "block" : "none";
  document.getElementById("relatorio-ano").style.display = tipo === "anual" ? "block" : "none";
  calcularRelatorioFinanceiro();
}

function calcularRelatorioFinanceiro() {
  const tipo = document.getElementById("tipo-relatorio-financeiro").value;
  let total = 0;
  let qtd = 0;
  
  let filtro = "";
  if (tipo === "diario") filtro = document.getElementById("relatorio-data").value;
  if (tipo === "mensal") filtro = document.getElementById("relatorio-mes").value;
  if (tipo === "anual") filtro = document.getElementById("relatorio-ano").value;

  if (!filtro) return;

  dados.forEach(d => {
    if (d.tipo !== "entrada") return;
    
    let match = false;
    if (tipo === "diario" && d.data === filtro) match = true;
    if (tipo === "mensal" && d.data.startsWith(filtro)) match = true;
    if (tipo === "anual" && d.data.startsWith(filtro)) match = true;

    if (match) {
      total += d.valor;
      qtd++;
    }
  });

  const liquido = total * 0.8; // Desconta 20%

  document.getElementById("relatorio-bruto").innerText = formatter.format(total);
  document.getElementById("relatorio-liquido").innerText = formatter.format(liquido);
  document.getElementById("relatorio-qtd").innerText = qtd;
}

let chartInstance = null;

function atualizarGrafico() {
  const ctx = document.getElementById('grafico-mensal');
  if (!ctx) return;

  // Pega o ano atual ou o ano selecionado no filtro "Anual"
  let anoRef = new Date().getFullYear();
  const tipoRelatorio = document.getElementById("tipo-relatorio-financeiro").value;
  if (tipoRelatorio === 'anual') {
    anoRef = parseInt(document.getElementById("relatorio-ano").value);
  }

  // Inicializa contagem dos 12 meses
  const contagemMeses = Array(12).fill(0);
  const nomesMeses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  dados.forEach(d => {
    if (d.tipo !== 'entrada') return;
    const data = new Date(d.data + 'T00:00:00'); // Garante fuso correto
    if (data.getFullYear() === anoRef) {
      contagemMeses[data.getMonth()]++;
    }
  });

  // Destroi gráfico anterior se existir para criar um novo
  if (chartInstance) {
    chartInstance.destroy();
  }

  chartInstance = new Chart(ctx, {
    type: 'doughnut', // Tipo Rosca (mais moderno que Pizza)
    data: {
      labels: nomesMeses,
      datasets: [{
        label: 'Serviços',
        data: contagemMeses,
        backgroundColor: [
          '#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#06b6d4', 
          '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#f43f5e'
        ],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          display: false // Esconde legenda para ficar mais limpo
        },
        title: {
          display: true,
          text: `Volume de Serviços (${anoRef})`,
          color: 'white'
        }
      }
    }
  });
}

function gerarTabelaMensal() {
  const container = document.getElementById("tabela-gestao-container");
  
  // Alternar visibilidade (Abrir/Fechar)
  if (container.style.display === "block") {
    container.style.display = "none";
    return;
  }
  container.style.display = "block";

  const tbody = document.getElementById("tabela-gestao-body");
  tbody.innerHTML = "";

  // Determina o ano de referência baseado no filtro atual
  let anoRef = new Date().getFullYear();
  const selectAno = document.getElementById("relatorio-ano");
  const tipo = document.getElementById("tipo-relatorio-financeiro").value;

  if (tipo === 'anual' && selectAno.value) {
    anoRef = parseInt(selectAno.value);
  }

  document.getElementById("titulo-tabela-gestao").textContent = `Demonstrativo Anual - ${anoRef}`;

  const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  let somaBruto = 0;
  let somaLiquido = 0;
  let somaDesconto = 0;

  meses.forEach((nomeMes, index) => {
    let totalBruto = 0;
    
    dados.forEach(d => {
      if (d.tipo !== 'entrada') return;
      const data = new Date(d.data + 'T00:00:00');
      if (data.getFullYear() === anoRef && data.getMonth() === index) {
        totalBruto += d.valor;
      }
    });

    const desconto = totalBruto * 0.20;
    const liquido = totalBruto - desconto;

    somaBruto += totalBruto;
    somaLiquido += liquido;
    somaDesconto += desconto;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${nomeMes}</td>
      <td>${formatter.format(totalBruto)}</td>
      <td style="color: #ef4444;">${formatter.format(desconto)}</td>
      <td style="color: #10b981;">${formatter.format(liquido)}</td>
    `;
    tbody.appendChild(tr);
  });

  // Linha de Totais
  const trTotal = document.createElement("tr");
  trTotal.style.fontWeight = "bold";
  trTotal.style.background = "rgba(255,255,255,0.1)";
  trTotal.innerHTML = `
    <td>TOTAL</td>
    <td>${formatter.format(somaBruto)}</td>
    <td style="color: #ef4444;">${formatter.format(somaDesconto)}</td>
    <td style="color: #10b981;">${formatter.format(somaLiquido)}</td>
  `;
  tbody.appendChild(trTotal);
}

async function gerarPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  
  const mesInput = document.getElementById("mes-relatorio").value;
  if (!mesInput) {
    alert("Selecione um mês para gerar o relatório.");
    return;
  }

  const [ano, mes] = mesInput.split('-');
  const nomeMes = new Date(ano, mes - 1).toLocaleString('pt-BR', { month: 'long' });

  // Cabeçalho
  doc.setFontSize(18);
  doc.text(`Relatório Mensal - ${nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)}/${ano}`, 14, 22);
  doc.setFontSize(10);
  doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')}`, 14, 28);

  // Processamento dos dados
  const linhasAlunos = [];
  const totaisFaculdade = {};

  dados.forEach(d => {
    if (!d.data.startsWith(mesInput) || d.tipo !== 'entrada') return;

    // Lógica de extração de Nome e Faculdade baseada na descrição salva
    let nome = "N/A";
    let faculdade = "Outros";
    let servico = "N/A";

    const fim = d.descricao.lastIndexOf(" (");
    if (fim !== -1) {
      const prefixo = d.descricao.substring(0, fim);
      const ultimoHifen = prefixo.lastIndexOf(" - ");
      
      if (ultimoHifen !== -1) {
        nome = prefixo.substring(0, ultimoHifen).trim();
        faculdade = prefixo.substring(ultimoHifen + 3).trim();
      } else {
        nome = prefixo; // Caso não tenha faculdade separada corretamente
      }
      servico = d.descricao.substring(fim + 2, d.descricao.length - 1);
    } else {
      nome = d.descricao;
    }

    linhasAlunos.push([
      new Date(d.data + 'T00:00:00').toLocaleDateString('pt-BR'),
      nome,
      faculdade,
      servico,
      formatter.format(d.valor)
    ]);

    if (!totaisFaculdade[faculdade]) totaisFaculdade[faculdade] = 0;
    totaisFaculdade[faculdade] += d.valor;
  });

  // Tabela 1: Detalhada por Aluno
  doc.autoTable({
    startY: 35,
    head: [['Data', 'Aluno', 'Faculdade', 'Serviço', 'Valor']],
    body: linhasAlunos,
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138] }, // Azul escuro
    styles: { fontSize: 9 }
  });

  // Tabela 2: Totais por Faculdade
  const linhasFaculdades = Object.keys(totaisFaculdade).map(f => {
    const bruto = totaisFaculdade[f];
    const taxa = bruto * 0.20;
    return [
      f,
      formatter.format(bruto),
      formatter.format(taxa)
    ];
  });

  doc.text("Repasse por Faculdade", 14, doc.lastAutoTable.finalY + 15);
  
  doc.autoTable({
    startY: doc.lastAutoTable.finalY + 20,
    head: [['Faculdade', 'Bruto', 'Taxa (20%)']],
    body: linhasFaculdades,
    theme: 'striped',
    headStyles: { fillColor: [16, 185, 129] } // Verde
  });

  doc.save(`Relatorio_${mesInput}.pdf`);
}

render();

// Inicialização de preços automáticos
document.getElementById("tipo-servico").addEventListener("change", atualizarPreco);
document.getElementById("qtd-simples").addEventListener("input", atualizarPreco);
document.getElementById("qtd-combinado").addEventListener("input", atualizarPreco);
atualizarPreco();

// Preencher select de anos
const selectAno = document.getElementById("relatorio-ano");
const anoAtual = new Date().getFullYear();
for (let i = anoAtual; i >= anoAtual - 5; i--) {
  const option = document.createElement("option");
  option.value = i;
  option.textContent = i;
  selectAno.appendChild(option);
}

// Inicializa datas
const hoje = new Date();
const dataLocal = new Date(hoje.getTime() - (hoje.getTimezoneOffset() * 60000));
document.getElementById("relatorio-data").value = dataLocal.toISOString().split('T')[0];
document.getElementById("relatorio-mes").value = dataLocal.toISOString().slice(0, 7);
document.getElementById("data").value = dataLocal.toISOString().split('T')[0];
calcularRelatorioFinanceiro();

// Inicializa mês do relatório
gerarRelatorio();
atualizarGrafico();

// Atualiza gráfico ao mudar filtros
document.getElementById("tipo-relatorio-financeiro").addEventListener("change", atualizarGrafico);
document.getElementById("relatorio-ano").addEventListener("change", atualizarGrafico);
