
const carrinho = JSON.parse(localStorage.getItem('carrinho_krstore')) || [];
const txentrega = document.getElementById('tx-entrega');
const totalpedido = document.getElementById('total');

function atualizarTotal() {
    const total = carrinho.reduce(
        (soma, item) => soma + Number(item.preco) * Number(item.quantidade),
        0
    );
    totalpedido.textContent = `R$ ${total.toFixed(2).replace('.', ',')}`;
}

txentrega.textContent = 'A consultar pelo WhatsApp';
atualizarTotal();

const formCheckout = document.getElementById('form-checkout');

formCheckout.addEventListener('submit', (evento) => {
    evento.preventDefault();

    if (carrinho.length === 0) {
        alert("Seu carrinho está vazio!");
        return;
    }

    const itensFormatados = carrinho.map(item => {
        const subtotalItem = item.preco * item.quantidade;
        return `- ${item.quantidade}x ${item.nome} - R$ ${subtotalItem.toFixed(2).replace('.', ',')}`;
    }).join('\n');

    const nome = document.getElementById('nome').value;
    const cep = document.getElementById('cep').value;
    const cidade = document.getElementById('cidade').value;
    const rua = document.getElementById('rua').value;
    const numero = document.getElementById('numero').value;
    const formaPagamento = document.getElementById('forma-pagamento').value;
    const taxaEntrega = txentrega.textContent;
    const totalGeral = totalpedido.textContent;
    
    const mensagemFinal = 
`*NOVO PEDIDO - KAROLLAY LOOK STORE* 🏋️‍♂️📦

*Dados do Cliente:*
Nome: ${nome}
Endereço: Rua ${rua}, Nº ${numero}
Cidade: ${cidade} | CEP: ${cep}

*🛒 Itens do Pedido:*
${itensFormatados}
*Resumo do Pedido:*
Taxa de Entrega: ${taxaEntrega}
Forma de Pagamento: ${formaPagamento}

*TOTAL FINAL: ${totalGeral}*`;

    const seuNumero = "556992882791"; // Substitua pelo seu número do WhatsApp com o código do país (ex: 55 para Brasil)
    const urlWhatsApp = `https://wa.me/${seuNumero}?text=${encodeURIComponent(mensagemFinal)}`;
    window.open(urlWhatsApp, '_blank');

    localStorage.removeItem('carrinho_krstore');
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 1000);
});
