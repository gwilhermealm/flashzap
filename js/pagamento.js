let lojaCheckout = null;
let carrinhoCheckout = [];
let slugAtual = null;

// Captura o slug da URL (?loja=minhaloja) ou do cache salvo pela vitrine
function obterSlugCheckout() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('loja')) {
        return params.get('loja').toLowerCase().trim();
    }

    const lojaSalva = JSON.parse(localStorage.getItem('loja_ativa_saas') || 'null');
    if (lojaSalva && lojaSalva.slug) {
        return lojaSalva.slug.toLowerCase().trim();
    }

    return null;
}

// Calcula contraste automático para o texto sobre a cor principal
function calcularCorContraste(hex) {
    const corLimpa = hex.replace('#', '');
    const r = parseInt(corLimpa.substr(0, 2), 16);
    const g = parseInt(corLimpa.substr(2, 2), 16);
    const b = parseInt(corLimpa.substr(4, 2), 16);
    const luminosidade = (r * 299 + g * 587 + b * 114) / 1000;
    return luminosidade > 155 ? '#000000' : '#ffffff';
}

// Aplica tema (claro/escuro), cor principal e logo/nome da loja no checkout
function aplicarIdentidadeCheckout(loja) {
    document.title = `Checkout | ${loja.nome}`;

    const tema = loja.tema || {};
    const modo = tema.modo || 'escuro';
    const corPrincipal = tema.cor_principal || tema.cor_destaque || '#25D366';
    const textoNaCorPrincipal = calcularCorContraste(corPrincipal);

    const root = document.documentElement;

    if (modo === 'claro') {
        root.style.setProperty('--background-cor', '#f4f4f6');
        root.style.setProperty('--background-cor-secundaria', '#ffffff');
        root.style.setProperty('--cor-texto', '#1a1a1a');
    } else {
        root.style.setProperty('--background-cor', '#22242A');
        root.style.setProperty('--background-cor-secundaria', '#32353d');
        root.style.setProperty('--cor-texto', '#ffffff');
    }

    root.style.setProperty('--cor-principal', corPrincipal);
    root.style.setProperty('--cor-texto-principal', textoNaCorPrincipal);

    root.classList.add('tema-pronto');

    const logoHeader = document.getElementById('loja-logo-header');
    const nomeHeader = document.getElementById('loja-nome-header');

    if (loja.logo_url && logoHeader) {
        logoHeader.src = loja.logo_url;
        logoHeader.style.display = 'block';
        if (nomeHeader) nomeHeader.style.display = 'none';
    } else if (nomeHeader) {
        nomeHeader.textContent = loja.nome.toUpperCase();
        nomeHeader.style.display = 'block';
        if (logoHeader) logoHeader.style.display = 'none';
    }

    // Configura a seta de voltar para retornar exatamente à vitrine dessa loja
    const btnVoltar = document.getElementById('btn-voltar-loja');
    if (btnVoltar) {
        btnVoltar.onclick = () => {
            window.location.href = `catalogo.html?loja=${loja.slug}`;
        };
    }
}

// Renderiza a lista de itens e calcula o total do carrinho da loja
function renderizarResumoCheckout() {
    const listaItensEl = document.getElementById('lista-resumo-itens');
    const totalPedidoEl = document.getElementById('total');

    if (!listaItensEl || !totalPedidoEl) return;

    if (carrinhoCheckout.length === 0) {
        listaItensEl.innerHTML = '<li style="opacity: 0.7;">Seu carrinho está vazio.</li>';
        totalPedidoEl.textContent = 'R$ 0,00';
        return;
    }

    let totalGeral = 0;

    listaItensEl.innerHTML = carrinhoCheckout.map(item => {
        const subtotal = Number(item.preco) * Number(item.quantidade);
        totalGeral += subtotal;
        return `
            <li>
                <span>${item.quantidade}x ${item.nome}</span>
                <strong>R$ ${subtotal.toFixed(2).replace('.', ',')}</strong>
            </li>
        `;
    }).join('');

    totalPedidoEl.textContent = `R$ ${totalGeral.toFixed(2).replace('.', ',')}`;
}

// Inicializa o checkout carregando a loja do Supabase e o carrinho isolado
async function iniciarCheckout() {
    slugAtual = obterSlugCheckout();

    if (!slugAtual) {
        alert('Nenhuma loja identificada para finalizar o pedido.');
        window.location.href = 'index.html';
        return;
    }

    // Carrega o carrinho específico desta loja
    carrinhoCheckout = JSON.parse(localStorage.getItem(`carrinho_${slugAtual}`)) || [];
    renderizarResumoCheckout();

    // Busca os dados completos da loja (tema, cores, nome e WhatsApp) no Supabase
    const { data: loja, error } = await db
        .from('lojas')
        .select('*')
        .eq('slug', slugAtual)
        .single();

    if (error || !loja) {
          document.documentElement.classList.add('tema-pronto');
        console.error('Erro ao carregar loja no checkout:', error?.message);
        alert('Loja não encontrada.');
        return;
    }

    lojaCheckout = loja;
    aplicarIdentidadeCheckout(loja);
}

// Envio do pedido para o WhatsApp da loja
const formCheckout = document.getElementById('form-checkout');

formCheckout.addEventListener('submit', (evento) => {
    evento.preventDefault();

    if (!lojaCheckout) {
        alert('Aguarde o carregamento dos dados da loja.');
        return;
    }

    if (carrinhoCheckout.length === 0) {
        alert('Seu carrinho está vazio!');
        return;
    }

    const whatsappLimpo = String(lojaCheckout.whatsapp || '').replace(/\D/g, '');
    if (!whatsappLimpo) {
        alert('Esta loja ainda não cadastrou um número de WhatsApp para receber pedidos.');
        return;
    }

    const itensFormatados = carrinhoCheckout.map(item => {
        const subtotalItem = Number(item.preco) * Number(item.quantidade);
        return `- ${item.quantidade}x ${item.nome} - R$ ${subtotalItem.toFixed(2).replace('.', ',')}`;
    }).join('\n');

    const nome = document.getElementById('nome').value.trim();
    const cep = document.getElementById('cep').value.trim();
    const cidade = document.getElementById('cidade').value.trim();
    const rua = document.getElementById('rua').value.trim();
    const numero = document.getElementById('numero').value.trim();
    const formaPagamento = document.getElementById('forma-pagamento').value;
    const taxaEntrega = document.getElementById('tx-entrega').textContent;
    const totalGeral = document.getElementById('total').textContent;
    const observacoes = document.getElementById('observacoes').value.trim();

    const mensagemFinal = 
`*NOVO PEDIDO - ${lojaCheckout.nome.toUpperCase()}* 📦

*Dados do Cliente:*
Nome: ${nome}
Endereço: Rua ${rua}, Nº ${numero}
Cidade: ${cidade} | CEP: ${cep}

*🛒 Itens do Pedido:*
${itensFormatados}

*Observações do Cliente:*
${observacoes || 'Nenhuma observação.'}

*Resumo do Pedido:*
Taxa de Entrega: ${taxaEntrega}
Forma de Pagamento: ${formaPagamento}

*TOTAL FINAL: ${totalGeral}*`;

    // Garante o DDI 55 caso o lojista tenha salvo apenas DDD + número (10 ou 11 dígitos)
    const numeroDestino = whatsappLimpo.length <= 11 ? `55${whatsappLimpo}` : whatsappLimpo;
    const urlWhatsApp = `https://wa.me/${numeroDestino}?text=${encodeURIComponent(mensagemFinal)}`;

    window.open(urlWhatsApp, '_blank');

    // Limpa apenas o carrinho dessa loja e redireciona de volta para a vitrine dela
    localStorage.removeItem(`carrinho_${slugAtual}`);
    setTimeout(() => {
        window.location.href = `catalogo.html?loja=${slugAtual}`;
    }, 1000);
});

document.addEventListener('DOMContentLoaded', iniciarCheckout);
