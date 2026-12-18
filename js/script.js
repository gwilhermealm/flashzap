let valorcarrinho = 0;
let lojaAtual = null;
let produtosDaLoja = [];
let carrinho = [];

// 1. Captura o slug da URL (?loja=minhaloja no Live Server OU /minhaloja na Vercel)
function obterSlugDaUrl() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('loja')) {
        return params.get('loja').toLowerCase().trim();
    }

    const slug = window.location.pathname.replace(/^\/|\/$/g, '').toLowerCase();
    if (!slug || slug === 'catalogo.html' || slug === 'index.html') {
        return null;
    }
    return slug;
}

// Menu lateral
function abrirFecharMenu() {
    const menu = document.getElementById('menu-lateral');
    const overlay = document.getElementById('overlay-menu');
    
    if (menu && overlay) {
        menu.classList.toggle('hidden');
        overlay.classList.toggle('hidden');
    }
}

// Calcula automaticamente se o texto em cima da cor principal deve ser preto ou branco
function calcularCorContraste(hex) {
    const corLimpa = hex.replace('#', '');
    const r = parseInt(corLimpa.substr(0, 2), 16);
    const g = parseInt(corLimpa.substr(2, 2), 16);
    const b = parseInt(corLimpa.substr(4, 2), 16);
    const luminosidade = (r * 299 + g * 587 + b * 114) / 1000;
    return luminosidade > 155 ? '#000000' : '#ffffff';
}

// 2. Aplica identidade visual (modo claro/escuro, cor principal, logo, banner, título e letreiro)
function aplicarIdentidadeDaLoja(loja) {
    document.title = `${loja.nome} | Catálogo Online`;

    const tema = loja.tema || {};
    const modo = tema.modo || 'escuro'; // 'claro' ou 'escuro'
    const corPrincipal = tema.cor_principal || tema.cor_destaque || '#25D366';
    const textoNaCorPrincipal = calcularCorContraste(corPrincipal);

    const root = document.documentElement;

    // 1. Aplica a base do Tema Claro ou Tema Escuro
    if (modo === 'claro') {
        root.style.setProperty('--background-cor', '#f4f4f6');
        root.style.setProperty('--background-cor-secundaria', '#ffffff');
        root.style.setProperty('--cor-texto', '#1a1a1a');
    } else {
        root.style.setProperty('--background-cor', '#22242A');
        root.style.setProperty('--background-cor-secundaria', '#32353d');
        root.style.setProperty('--cor-texto', '#ffffff');
    }

    // 2. Aplica a Cor Principal da marca (Header, Faixa, Footer, Categorias e Botões)
    root.style.setProperty('--cor-principal', corPrincipal);
    root.style.setProperty('--cor-texto-principal', textoNaCorPrincipal);
     root.classList.add('tema-pronto');

    // 3. Controla Logo (PNG) ou Nome em Texto no Header e Footer
    const logoHeader = document.getElementById('loja-logo-header');
    const nomeHeader = document.getElementById('loja-nome-header');
    const logoFooter = document.getElementById('loja-logo-footer');
    const nomeFooter = document.getElementById('loja-nome-footer');

    if (loja.logo_url) {
        if (logoHeader) {
            logoHeader.src = loja.logo_url;
            logoHeader.style.display = 'block';
        }
        if (nomeHeader) {
            nomeHeader.style.display = 'none';
        }
        if (logoFooter) {
            logoFooter.src = loja.logo_url;
            logoFooter.style.display = 'inline-block';
        }
        if (nomeFooter) {
            nomeFooter.style.display = 'none';
        }
    } else {
        if (logoHeader) {
            logoHeader.style.display = 'none';
        }
        if (nomeHeader) {
            nomeHeader.textContent = loja.nome.toUpperCase();
            nomeHeader.style.display = 'block';
        }
        if (logoFooter) {
            logoFooter.style.display = 'none';
        }
        if (nomeFooter) {
            nomeFooter.textContent = loja.nome.toUpperCase();
            nomeFooter.style.display = 'block';
        }
    }

    // 4. Controla o Banner Dinâmico nos <figure> do slider (com Fallback)
    const figurasBanner = document.querySelectorAll('.slider figure');

    if (figurasBanner.length > 0) {
        let urlBannerFinal = loja.banner_url;

        if (!urlBannerFinal) {
            const bgBanner = modo === 'claro' ? '%23e4e4e7' : '%232a2d35';
            const corBorda = encodeURIComponent(corPrincipal);
            const corTextoBanner = modo === 'claro' ? '%2352525b' : '%23a1a1aa';
            const nomeEscapado = encodeURIComponent(loja.nome.toUpperCase());

            urlBannerFinal = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='1808' height='592' viewBox='0 0 1808 592'>` +
                `<rect width='1808' height='592' fill='${bgBanner}'/>` +
                `<rect x='36' y='36' width='1736' height='520' rx='24' fill='none' stroke='${corBorda}' stroke-width='4' stroke-dasharray='18 14' opacity='0.6'/>` +
                `<text x='50%25' y='44%25' dominant-baseline='middle' text-anchor='middle' fill='${corTextoBanner}' font-family='sans-serif' font-weight='bold' font-size='44' letter-spacing='6'>SEU BANNER AQUI</text>` +
                `<text x='50%25' y='56%25' dominant-baseline='middle' text-anchor='middle' fill='${corBorda}' font-family='sans-serif' font-weight='bold' font-size='26' letter-spacing='3'>${nomeEscapado} • 1808 x 592 px</text>` +
                `</svg>`;
        }

        figurasBanner.forEach(fig => {
            fig.style.backgroundImage = `url("${urlBannerFinal}")`;
        });
    }

    // 5. Atualiza o Letreiro e o Link do WhatsApp no Rodapé
    const marqueeNome = document.getElementById('marquee-nome-loja');
    const linkZapFooter = document.getElementById('link-whatsapp-loja');

    if (marqueeNome) {
        marqueeNome.textContent = loja.nome.toUpperCase();
    }

    if (linkZapFooter && loja.whatsapp) {
        const telLimpo = loja.whatsapp.replace(/\D/g, '');
        linkZapFooter.href = `https://wa.me/${telLimpo}`;
    }
}

// 3. Carrega Loja + Produtos e monta categorias dinâmicas
async function iniciarCatalogo() {
    const vitrine = document.getElementById('vitrine-produtos');
    const slug = obterSlugDaUrl();

    if (!slug) {
        if (vitrine) vitrine.innerHTML = '<p style="text-align:center; padding:40px;">Nenhuma loja informada na URL.</p>';
        return;
    }

    // Busca dados da loja no Supabase usando seu cliente 'db'
    const { data: loja, error: erroLoja } = await db
        .from('lojas')
        .select('*')
        .eq('slug', slug)
        .single();

    if (erroLoja || !loja) {
        document.documentElement.classList.add('tema-pronto');
        console.error('Erro ao buscar loja:', erroLoja?.message);
        if (vitrine) vitrine.innerHTML = '<h2 style="text-align:center; padding:40px;">Loja não encontrada 😕</h2>';
        return;
    }

    // Verifica se o plano ou trial estão ativos
      // Verifica se o plano ou trial estão ativos (e dentro da validade)
    const agora = new Date();
    const expiraEm = loja.trial_expira_em ? new Date(loja.trial_expira_em) : null;
    const trialValido = loja.plano_status === 'trial' && expiraEm && expiraEm > agora;
    const planoAtivo = loja.plano_status === 'ativo' && (!expiraEm || expiraEm > agora);

    if (!planoAtivo && !trialValido) {
        // Garante que a página apareça (remove tela de loading/invisível)
        document.documentElement.classList.add('tema-pronto');
        document.title = `${loja.nome} | Loja Indisponível`;

        // Aplica a cor/tema básico da loja (opcional, para manter o visual)
        aplicarIdentidadeDaLoja(loja);

        // Esconde slider, letreiro, barras de categoria e seletor de tamanho
        const elementosEsconder = [
            document.getElementById('loja-slider'),
            document.querySelector('.marquee-container'),
            document.getElementById('nav-categorias-dinamico'),
            document.querySelector('.tamanho-cards'),
            document.querySelector('.cardcout'),
            document.querySelector('.menu')
        ];
        elementosEsconder.forEach(el => {
            if (el) el.style.display = 'none';
        });

        // Exibe o aviso de loja bloqueada/suspensa na vitrine
        const zapLimpo = String(loja.whatsapp || '').replace(/\D/g, '');
        const zapDDI = zapLimpo.length <= 11 ? `55${zapLimpo}` : zapLimpo;

        if (vitrine) {
            vitrine.style.display = 'block';
            vitrine.innerHTML = `
                <div style="
                    max-width: 480px;
                    margin: 80px auto;
                    padding: 40px 25px;
                    text-align: center;
                    background: var(--background-cor-secundaria, #32353d);
                    color: var(--cor-texto, #ffffff);
                    border-radius: 16px;
                    border: 1px solid rgba(255,255,255,0.1);
                    box-shadow: 0 10px 30px rgba(0,0,0,0.3);
                ">
                    <span class="material-symbols-outlined" style="font-size: 56px; color: #ef4444; margin-bottom: 12px;">
                        block
                    </span>
                    <h2 style="margin: 0 0 10px; font-size: 1.5rem;">
                        Catálogo Temporariamente Indisponível
                    </h2>
                    <p style="margin: 0 0 24px; opacity: 0.85; line-height: 1.5;">
                        Esta loja está suspensa no momento. Se você é cliente, entre em contato diretamente com o lojista.
                    </p>
                    ${zapLimpo ? `
                        <a href="https://wa.me/${zapDDI}" target="_blank" style="
                            display: inline-block;
                            background: #25D366;
                            color: #ffffff;
                            text-decoration: none;
                            padding: 12px 24px;
                            border-radius: 8px;
                            font-weight: bold;
                        ">
                            Falar no WhatsApp
                        </a>
                    ` : ''}
                </div>
            `;
        }
        return;
    }


    lojaAtual = loja;
    // Salva os dados da loja atual para o pagamento.html conseguir ler o WhatsApp e Nome depois
    localStorage.setItem('loja_ativa_saas', JSON.stringify({
        id: loja.id,
        nome: loja.nome,
        slug: loja.slug,
        whatsapp: loja.whatsapp,
        logo_url: loja.logo_url,
        tema: loja.tema
    }));

    // Carrega o carrinho específico desta loja
    carrinho = JSON.parse(localStorage.getItem(`carrinho_${loja.slug}`)) || [];
    atualizarInterfaceCarrinho();

    // Aplica visual da loja
    aplicarIdentidadeDaLoja(loja);

    // Busca apenas os produtos desta loja
    const { data: produtos, error: erroProdutos } = await db
        .from('produtos')
        .select('*')
        .eq('loja_id', loja.id)
        .order('created_at', { ascending: false });

    if (erroProdutos) {
        console.error('Erro ao carregar produtos:', erroProdutos.message);
        return;
    }

    produtosDaLoja = produtos || [];
    montarMenusCategorias(produtosDaLoja);
    renderizarProdutos('TODOS');
}

// Monta o menu lateral e a barra horizontal com base nas categorias reais dos produtos
function montarMenusCategorias(produtos) {
    const categoriasUnicas = [...new Set(
        produtos
            .map(p => (p.categoria || 'Geral').trim())
            .filter(Boolean)
    )];

    const menuLateral = document.getElementById('menu-categorias-dinamico');
    const navMarcas = document.getElementById('nav-categorias-dinamico');

    if (menuLateral) {
        menuLateral.innerHTML = `<a href="#" onclick="renderizarProdutos('TODOS'); abrirFecharMenu(); return false;">TODOS</a>` +
            categoriasUnicas.map(cat => {
                const catSegura = cat.replace(/'/g, "\\'");
                return `<a href="#" onclick="renderizarProdutos('${catSegura}'); abrirFecharMenu(); return false;">${cat.toUpperCase()}</a>`;
            }).join('');
    }

    if (navMarcas) {
        navMarcas.innerHTML = `<span onclick="renderizarProdutos('TODOS')">TODOS</span>` +
            categoriasUnicas.map(cat => {
                const catSegura = cat.replace(/'/g, "\\'");
                return `<span onclick="renderizarProdutos('${catSegura}')">${cat.toUpperCase()}</span>`;
            }).join('');
    }
}


// Renderização dos cards filtrados por categoria
function renderizarProdutos(categoriaFiltro = 'TODOS') {
    const vitrine = document.getElementById('vitrine-produtos');
    if (!vitrine) return;

    const filtrados = categoriaFiltro === 'TODOS'
        ? produtosDaLoja
        : produtosDaLoja.filter(p => (p.categoria || 'Geral').trim().toLowerCase() === categoriaFiltro.toLowerCase());

    if (filtrados.length === 0) {
        vitrine.innerHTML = '<p style="text-align:center; width:100%; padding:40px;">Nenhum produto encontrado nesta categoria.</p>';
        return;
    }

    const PLACEHOLDER_SVG = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'><rect width='400' height='400' fill='%2332353d'/><text x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%23888888' font-family='sans-serif' font-size='20'>Sem Foto</text></svg>";

    vitrine.innerHTML = filtrados.map(produto => {
        const isEsgotado = !produto.ativo;
        const fotoUrl = (Array.isArray(produto.imagens) && produto.imagens.length > 0)
            ? produto.imagens[0]
            : (produto.imagem_url || PLACEHOLDER_SVG);

        const precoFinal = Number(produto.preco_promocional || produto.preco);
        const descricao = String(produto.descricao || '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[c]);

        return `
            <div class="card-produto ${isEsgotado ? 'produto-esgotado' : ''}">
                <div class="img-card">
                    <img src="${fotoUrl}" alt="${produto.nome}" loading="lazy">
                </div>
                <div class="info-card">
                    <h3>${produto.nome}</h3>
                    <p class="preco">
                        ${produto.preco_promocional 
                            ? `<span style="text-decoration: line-through; font-size: 0.85em; opacity: 0.7;">R$ ${Number(produto.preco).toFixed(2).replace('.', ',')}</span> R$ ${precoFinal.toFixed(2).replace('.', ',')}`
                            : `R$ ${precoFinal.toFixed(2).replace('.', ',')}`
                        }
                    </p>
                    <p class="descricao-produto" style="white-space: pre-line;">${descricao}</p>
                    
                    <button 
                        class="btn-adc-carrinho" 
                        ${isEsgotado ? 'disabled' : ''}
                        onclick="adicionarProdutoPorId('${produto.id}')"
                    >
                        ${isEsgotado ? 'Esgotado' : 'Adicionar ao carrinho'}
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// ==========================================
// FUNÇÕES DO CARRINHO (Isoladas por loja)
// ==========================================

function abrirFecharCarrinho() {
    const carrinhoEl = document.getElementById('carrinho-lateral');
    if (carrinhoEl) carrinhoEl.classList.toggle('hidden');
}

document.addEventListener('click', function(event) {
    const carrinhoEl = document.getElementById('carrinho-lateral');
    const iconeCarrinho = document.querySelector('.cardcout');
    
    if (
        carrinhoEl && 
        iconeCarrinho && 
        !carrinhoEl.contains(event.target) && 
        !iconeCarrinho.contains(event.target) && 
        !event.target.closest('.btn-adc-carrinho') &&
        !event.target.closest('.btn-remover-item') &&
        !carrinhoEl.classList.contains('hidden')
    ) {
        carrinhoEl.classList.add('hidden');
    }
});

// Busca os dados direto do array produtosDaLoja pelo ID (evita erro de aspas/SVG no HTML)
function adicionarProdutoPorId(id) {
    const produto = produtosDaLoja.find(p => String(p.id) === String(id));
    if (!produto) return;

    const PLACEHOLDER_SVG = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'><rect width='400' height='400' fill='%2332353d'/><text x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%23888888' font-family='sans-serif' font-size='20'>Sem Foto</text></svg>";
    const fotoUrl = (Array.isArray(produto.imagens) && produto.imagens.length > 0)
        ? produto.imagens[0]
        : (produto.imagem_url || PLACEHOLDER_SVG);
    const precoFinal = Number(produto.preco_promocional || produto.preco);

    adicionarAoCarrinho(produto.id, produto.nome, precoFinal, fotoUrl);
}

function adicionarAoCarrinho(id, nome, preco, imagem) {
    const itemExistente = carrinho.find(item => String(item.id) === String(id));
    
    if (itemExistente) {
        itemExistente.quantidade += 1;
    } else {
        carrinho.push({
            id: id,
            chave: String(id),
            nome: nome,
            preco: preco,
            imagem: imagem,
            quantidade: 1
        });
    }

    salvarCarrinho();
    atualizarInterfaceCarrinho();
    
    if (typeof Swal !== 'undefined') {
        const Toast = Swal.mixin({
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 1500
        });
        Toast.fire({ icon: 'success', title: 'Produto adicionado!' });
    }
}

function salvarCarrinho() {
    if (!lojaAtual) return;
    localStorage.setItem(`carrinho_${lojaAtual.slug}`, JSON.stringify(carrinho));
}

function atualizarInterfaceCarrinho() {
    const containerItens = document.getElementById('carrinho-itens');
    const contador = document.querySelector('.contador');
    const totalElemento = document.getElementById('cart-total');
    
    if (!containerItens) return;
    containerItens.innerHTML = '';
    let totalGeral = 0;
    let totalItens = 0;

    carrinho.forEach(item => {
        totalGeral += item.preco * item.quantidade;
        totalItens += item.quantidade;

        containerItens.innerHTML += `
            <div class="item-carrinho" style="display: flex; gap: 10px; margin-bottom: 15px; border-bottom: 1px solid #eee; padding-bottom: 10px;">
                <img src="${item.imagem}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 5px;">
                <div style="flex: 1;">
                    <p style="font-size: 12px; font-weight: bold; margin: 0;">${item.nome}</p>
                    <p style="font-size: 12px; margin: 0;">${item.quantidade}x R$ ${Number(item.preco).toFixed(2).replace('.', ',')}</p>
                </div>
                <button class="btn-remover-item" onclick="removerDoCarrinho('${item.chave}')" style="background: none; border: none; color: #fb1601; cursor: pointer;">
                    <span class="material-symbols-outlined">delete</span>
                </button>
            </div>
        `;
    });

    if (contador) contador.innerHTML = totalItens;
    if (totalElemento) totalElemento.innerText = `R$ ${totalGeral.toFixed(2).replace('.', ',')}`;
    valorcarrinho = totalGeral;
}

function removerDoCarrinho(chave) {
    carrinho = carrinho.filter(item => item.chave !== chave);
    salvarCarrinho();
    atualizarInterfaceCarrinho();
}

function finalizarCarrinho() {
    if (carrinho.length === 0) {
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                icon: 'info',
                title: 'Carrinho vazio',
                text: 'Adicione pelo menos um produto antes de finalizar o pedido.',
                confirmButtonColor: lojaAtual?.tema?.cor_principal || '#000000'
            });
        } else {
            alert('Adicione pelo menos um produto antes de finalizar o pedido.');
        }
        return;
    }

    // Passa o slug na URL do pagamento para o pagamento.html saber de qual loja é o carrinho e WhatsApp
    window.location.href = `/pagamento.html?loja=${lojaAtual.slug}`;
}

document.addEventListener('DOMContentLoaded', iniciarCatalogo);