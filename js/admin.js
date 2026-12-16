let lojaAdmin = null;

// 1. Verifica sessão e carrega EXCLUSIVAMENTE a loja do usuário logado
async function iniciarPainelAdmin() {
    const { data: { session }, error: erroSessao } = await db.auth.getSession();

    if (erroSessao || !session) {
        window.location.href = 'login.html';
        return;
    }

    const { data: loja, error: erroLoja } = await db
        .from('lojas')
        .select('*')
        .eq('owner_id', session.user.id)
        .single();

    if (erroLoja || !loja) {
        console.error('Loja não encontrada para este usuário:', erroLoja?.message);
        await Swal.fire({
            icon: 'warning',
            title: 'Loja não encontrada',
            text: 'Não encontramos uma loja vinculada à sua conta.'
        });
        await db.auth.signOut();
        window.location.href = 'login.html';
        return;
    }

    lojaAdmin = loja;
    preencherCabecalhoLoja(loja);
    preencherPreviewIdentidade(loja);
    await renderizarOptionsProdutos();
}

function preencherCabecalhoLoja(loja) {
    const sidebarNome = document.getElementById('sidebar-nome-loja');
    const topbarTitulo = document.getElementById('topbar-titulo-loja');
    const topbarSlug = document.getElementById('topbar-slug-loja');
    const btnVitrine = document.getElementById('btn-abrir-vitrine');

    if (sidebarNome) sidebarNome.textContent = loja.nome;
    if (topbarTitulo) topbarTitulo.textContent = `Loja: ${loja.nome}`;
    if (topbarSlug) topbarSlug.textContent = `Rota: /${loja.slug}`;
    if (btnVitrine) btnVitrine.href = `catalogo.html?loja=${loja.slug}`;
}

function copiarLinkLoja() {
    if (!lojaAdmin) return;
    const urlLoja = `${window.location.origin}/catalogo.html?loja=${lojaAdmin.slug}`;
    navigator.clipboard.writeText(urlLoja);
    Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'Link da loja copiado!',
        showConfirmButton: false,
        timer: 1500
    });
}

async function handleLogout() {
    await db.auth.signOut();
    window.location.href = 'login.html';
}

// Navegação entre abas do menu lateral
document.querySelectorAll('.menu-item[data-target]').forEach(item => {
    item.addEventListener('click', function () {
        document.querySelectorAll('.menu-item').forEach(i => i.classList.remove('active'));
        this.classList.add('active');

        document.querySelectorAll('.card-admin').forEach(section => {
            section.style.display = 'none';
        });

        const targetId = this.getAttribute('data-target');
        document.getElementById(targetId).style.display = 'block';
    });
});

// ==========================================
// 2. LISTAGEM ISOLADA DOS PRODUTOS DA LOJA
// ==========================================
async function renderizarOptionsProdutos() {
    if (!lojaAdmin) return;

    const { data: produtos, error } = await db
        .from('produtos')
        .select('id, nome, preco, ativo, imagens, descricao, categoria')
        .eq('loja_id', lojaAdmin.id)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Erro ao buscar produtos:', error.message);
        return;
    }

    const datalistCategorias = document.getElementById('lista-categorias-loja');
    if (datalistCategorias) {
        const categoriasUnicas = [...new Set((produtos || []).map(p => p.categoria).filter(Boolean))];
        datalistCategorias.innerHTML = categoriasUnicas.map(c => `<option value="${c}">`).join('');
    }

    const selectPreco = document.getElementById('select-preco-produto');
    const selectEstoque = document.getElementById('select-estoque-produto');
    const selectEditar = document.getElementById('select-editar-produto');

    const templatePadrao = '<option value="">Selecione um produto...</option>';
    if (selectPreco) selectPreco.innerHTML = templatePadrao;
    if (selectEstoque) selectEstoque.innerHTML = templatePadrao;
    if (selectEditar) selectEditar.innerHTML = templatePadrao;

    (produtos || []).forEach(produto => {
        if (selectPreco) {
            const optionPreco = document.createElement('option');
            optionPreco.value = produto.id;
            optionPreco.textContent = `${produto.nome} - Atual: R$ ${parseFloat(produto.preco).toFixed(2).replace('.', ',')}`;
            selectPreco.appendChild(optionPreco);
        }

        if (selectEstoque) {
            const optionEstoque = document.createElement('option');
            optionEstoque.value = produto.id;
            optionEstoque.textContent = `${produto.nome} - ${produto.ativo ? 'Disponível' : 'Esgotado'}`;
            selectEstoque.appendChild(optionEstoque);
        }

        if (selectEditar) {
            const primeiraImagem = Array.isArray(produto.imagens)
                ? (produto.imagens[0] || '')
                : (produto.imagens || '');

            const optionEditar = document.createElement('option');
            optionEditar.value = produto.id;
            optionEditar.textContent = produto.nome;
            optionEditar.dataset.nome = produto.nome;
            optionEditar.dataset.categoria = produto.categoria || '';
            optionEditar.dataset.imagem = primeiraImagem;
            optionEditar.dataset.descricao = produto.descricao || '';
            selectEditar.appendChild(optionEditar);
        }
    });
}

// ==========================================
// 3. CADASTRAR PRODUTO (WebP + imagens: [fotoUrl])
// ==========================================
async function handleAddProduct() {
    if (!lojaAdmin) return;

    const nome = document.querySelector('#nome-produto').value.trim();
    const preco = document.querySelector('#preco-produto').value;
    const categoria = document.querySelector('#marca-produto').value.trim() || 'Geral';
    const descricao = document.querySelector('#descricao-produto').value.trim();
    const fotoArquivo = document.getElementById('foto-produto').files[0];
    const btnSalvar = document.getElementById('btn-cadastrar-produto');

    if (!nome || !preco || !fotoArquivo) {
        Swal.fire({
            icon: 'error',
            title: 'Campos obrigatórios',
            text: 'Preencha nome, preço e selecione uma foto do produto!'
        });
        return;
    }

    try {
        if (btnSalvar) {
            btnSalvar.disabled = true;
            btnSalvar.textContent = 'Otimizando e enviando...';
        }

        const fotoUrl = await uploadImagemProduto(db, fotoArquivo, lojaAdmin.id);

        const { error: dbError } = await db
            .from('produtos')
            .insert([
                {
                    loja_id: lojaAdmin.id,
                    nome,
                    categoria,
                    preco: parseFloat(preco),
                    imagens: [fotoUrl],
                    descricao,
                    ativo: true
                }
            ]);

        if (dbError) throw dbError;

        await Swal.fire({
            title: 'Sucesso!',
            text: 'Produto cadastrado com sucesso!',
            icon: 'success',
            timer: 1200,
            showConfirmButton: false
        });

        document.querySelector('#nome-produto').value = '';
        document.querySelector('#preco-produto').value = '';
        document.querySelector('#descricao-produto').value = '';
        document.getElementById('foto-produto').value = '';
        await renderizarOptionsProdutos();

    } catch (error) {
        console.error('Erro ao cadastrar produto:', error.message);
        Swal.fire({
            icon: 'error',
            title: 'Erro ao cadastrar',
            text: error.message
        });
    } finally {
        if (btnSalvar) {
            btnSalvar.disabled = false;
            btnSalvar.textContent = 'Cadastrar Produto';
        }
    }
}

// ==========================================
// 4. ATUALIZAR PREÇO E ESTOQUE
// ==========================================
async function handleUpdatePrice() {
    if (!lojaAdmin) return;

    const novoPreco = document.getElementById('nv-preco');
    const opcaoselecionada = document.getElementById('select-preco-produto').value;
    const precoatualizado = parseFloat(novoPreco.value);

    if (!opcaoselecionada || isNaN(precoatualizado) || precoatualizado <= 0) {
        Swal.fire({
            icon: 'warning',
            title: 'Atenção!',
            text: 'Selecione um produto e informe um preço válido.'
        });
        return;
    }

    const { error: updateError } = await db
        .from('produtos')
        .update({ preco: precoatualizado })
        .eq('id', opcaoselecionada)
        .eq('loja_id', lojaAdmin.id);

    if (updateError) {
        Swal.fire({ icon: 'error', title: 'Erro', text: updateError.message });
    } else {
        Swal.fire({ icon: 'success', title: 'Preço atualizado!', timer: 1000, showConfirmButton: false });
        novoPreco.value = '';
        await renderizarOptionsProdutos();
    }
}

async function statusProduto() {
    if (!lojaAdmin) return;

    const opcaoselecionada = document.getElementById('select-estoque-produto').value;
    const opcaostatus = document.getElementById('ativar-desativar').value;

    if (!opcaoselecionada) {
        Swal.fire({ icon: 'warning', title: 'Atenção', text: 'Selecione um produto.' });
        return;
    }

    const { error: updateError } = await db
        .from('produtos')
        .update({ ativo: opcaostatus === 'true' })
        .eq('id', opcaoselecionada)
        .eq('loja_id', lojaAdmin.id);

    if (updateError) {
        Swal.fire({ icon: 'error', title: 'Erro', text: updateError.message });
    } else {
        Swal.fire({ icon: 'success', title: 'Status atualizado!', timer: 1000, showConfirmButton: false });
        await renderizarOptionsProdutos();
    }
}

// ==========================================
// 5. EDITAR E EXCLUIR PRODUTO
// ==========================================
async function handleDeleteProduct() {
    if (!lojaAdmin) return;

    const select = document.getElementById('select-editar-produto');
    const idProduto = select.value;
    const opcaoSelecionada = select.options[select.selectedIndex];

    if (!idProduto) {
        Swal.fire({ icon: 'warning', title: 'Atenção', text: 'Selecione um produto para excluir.' });
        return;
    }

    const nomeProduto = opcaoSelecionada.dataset.nome;
    const imagemUrl = opcaoSelecionada.dataset.imagem;

    const confirmacao = await Swal.fire({
        title: 'Tem certeza?',
        text: `Deseja excluir "${nomeProduto}"? Essa ação não pode ser desfeita.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d32f2f',
        confirmButtonText: 'Sim, excluir',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacao.isConfirmed) return;

    try {
        const caminhoAntigo = extrairCaminhoStorage(imagemUrl);
        if (caminhoAntigo) {
            await db.storage.from('imagens_produtos').remove([caminhoAntigo]);
        }

        const { error: dbError } = await db
            .from('produtos')
            .delete()
            .eq('id', idProduto)
            .eq('loja_id', lojaAdmin.id);

        if (dbError) throw dbError;

        await Swal.fire({
            icon: 'success',
            title: 'Excluído!',
            text: 'Produto removido com sucesso.',
            timer: 1200,
            showConfirmButton: false
        });

        carregarDadosEdicao('');
        await renderizarOptionsProdutos();
    } catch (error) {
        console.error('Erro ao excluir produto:', error.message);
        Swal.fire({ icon: 'error', title: 'Erro', text: error.message });
    }
}

async function handleEditProduct() {
    if (!lojaAdmin) return;

    const select = document.getElementById('select-editar-produto');
    const idProduto = select.value;
    const opcaoSelecionada = select.options[select.selectedIndex];
    const nome = document.getElementById('edit-nome-produto').value.trim();
    const categoriaInput = document.getElementById('edit-categoria-produto');
    const categoria = categoriaInput ? (categoriaInput.value.trim() || 'Geral') : (opcaoSelecionada.dataset.categoria || 'Geral');
    const descricao = document.getElementById('edit-descricao-produto').value.trim();
    const fotoArquivo = document.getElementById('edit-foto-produto').files[0];

    if (!idProduto || !nome) {
        Swal.fire({ icon: 'warning', title: 'Atenção', text: 'Selecione um produto e informe o nome.' });
        return;
    }

    try {
        const dadosAtualizados = { nome, categoria, descricao };
        const fotoAntigaUrl = opcaoSelecionada?.dataset?.imagem;

        if (fotoArquivo) {
            const novaFotoUrl = await uploadImagemProduto(db, fotoArquivo, lojaAdmin.id);
            dadosAtualizados.imagens = [novaFotoUrl];

            const caminhoAntigo = extrairCaminhoStorage(fotoAntigaUrl);
            if (caminhoAntigo) {
                await db.storage.from('imagens_produtos').remove([caminhoAntigo]);
            }
        }

        const { error: updateError } = await db
            .from('produtos')
            .update(dadosAtualizados)
            .eq('id', idProduto)
            .eq('loja_id', lojaAdmin.id);

        if (updateError) throw updateError;

        await renderizarOptionsProdutos();
        document.getElementById('select-editar-produto').value = idProduto;
        carregarDadosEdicao(idProduto);

        await Swal.fire({
            icon: 'success',
            title: 'Alterações salvas!',
            timer: 1200,
            showConfirmButton: false
        });
    } catch (error) {
        console.error('Erro ao editar produto:', error.message);
        Swal.fire({ icon: 'error', title: 'Erro', text: error.message });
    }
}

function carregarDadosEdicao(idProduto) {
    const select = document.getElementById('select-editar-produto');
    const opcaoSelecionada = select.options[select.selectedIndex];

    const inputNome = document.getElementById('edit-nome-produto');
    const inputCategoria = document.getElementById('edit-categoria-produto');
    const inputDescricao = document.getElementById('edit-descricao-produto');
    const imgAtual = document.getElementById('preview-foto-atual');
    const imgNova = document.getElementById('preview-foto-nova');
    const inputFoto = document.getElementById('edit-foto-produto');

    if (!idProduto) {
        inputNome.value = '';
        if (inputCategoria) inputCategoria.value = '';
        inputDescricao.value = '';
        imgAtual.src = '';
        imgAtual.style.display = 'none';
        imgNova.src = '';
        imgNova.style.display = 'none';
        inputFoto.value = '';
        return;
    }

    inputNome.value = opcaoSelecionada.dataset.nome || '';
    if (inputCategoria) inputCategoria.value = opcaoSelecionada.dataset.categoria || '';
    inputDescricao.value = opcaoSelecionada.dataset.descricao || '';

    const urlFotoBanco = opcaoSelecionada.dataset.imagem;
    if (urlFotoBanco) {
        imgAtual.src = urlFotoBanco;
        imgAtual.style.display = 'block';
    } else {
        imgAtual.src = '';
        imgAtual.style.display = 'none';
    }

    imgNova.src = '';
    imgNova.style.display = 'none';
    inputFoto.value = '';
}

function previewNovaImagem(event) {
    const arquivo = event.target.files[0];
    const preview = document.getElementById('preview-foto-nova');

    if (arquivo) {
        preview.src = URL.createObjectURL(arquivo);
        preview.style.display = 'block';
    } else {
        preview.src = '';
        preview.style.display = 'none';
    }
}

// ==========================================
// 6. ATUALIZAR LOGO E BANNER DA LOJA
// ==========================================
function preencherPreviewIdentidade(loja) {
    const imgLogo = document.getElementById('preview-logo-loja');
    const txtSemLogo = document.getElementById('sem-logo-texto');
    const imgBanner = document.getElementById('preview-banner-loja');
    const txtSemBanner = document.getElementById('sem-banner-texto');

    if (loja.logo_url && imgLogo) {
        imgLogo.src = loja.logo_url;
        imgLogo.style.display = 'block';
        if (txtSemLogo) txtSemLogo.style.display = 'none';
    }

    if (loja.banner_url && imgBanner) {
        imgBanner.src = loja.banner_url;
        imgBanner.style.display = 'block';
        if (txtSemBanner) txtSemBanner.style.display = 'none';
    }
}

function previewArquivoIdentidade(event, imgId, textoVazioId) {
    const arquivo = event.target.files[0];
    const imgEl = document.getElementById(imgId);
    const txtEl = document.getElementById(textoVazioId);

    if (arquivo && imgEl) {
        imgEl.src = URL.createObjectURL(arquivo);
        imgEl.style.display = 'block';
        if (txtEl) txtEl.style.display = 'none';
    }
}

async function handleSalvarIdentidade() {
    if (!lojaAdmin) return;

    const arquivoLogo = document.getElementById('input-logo-loja').files[0];
    const arquivoBanner = document.getElementById('input-banner-loja').files[0];
    const btnSalvar = document.getElementById('btn-salvar-identidade');

    if (!arquivoLogo && !arquivoBanner) {
        Swal.fire({
            icon: 'info',
            title: 'Nenhuma alteração',
            text: 'Selecione uma nova logo ou um novo banner antes de salvar.'
        });
        return;
    }

    try {
        btnSalvar.disabled = true;
        btnSalvar.textContent = 'Otimizando e salvando...';

        const atualizacoes = {};

        if (arquivoLogo) {
            const novaLogoUrl = await uploadLogoLoja(db, arquivoLogo, lojaAdmin.id);
            atualizacoes.logo_url = novaLogoUrl;

            const logoAntiga = extrairCaminhoStorage(lojaAdmin.logo_url);
            if (logoAntiga) {
                await db.storage.from('imagens_produtos').remove([logoAntiga]);
            }
        }

        if (arquivoBanner) {
            const novoBannerUrl = await uploadBannerLoja(db, arquivoBanner, lojaAdmin.id);
            atualizacoes.banner_url = novoBannerUrl;

            const bannerAntigo = extrairCaminhoStorage(lojaAdmin.banner_url);
            if (bannerAntigo) {
                await db.storage.from('imagens_produtos').remove([bannerAntigo]);
            }
        }

        const { data: lojaAtualizada, error } = await db
            .from('lojas')
            .update(atualizacoes)
            .eq('id', lojaAdmin.id)
            .select()
            .single();

        if (error) throw error;

        lojaAdmin = lojaAtualizada;
        document.getElementById('input-logo-loja').value = '';
        document.getElementById('input-banner-loja').value = '';
        preencherPreviewIdentidade(lojaAdmin);

        await Swal.fire({
            icon: 'success',
            title: 'Identidade atualizada!',
            text: 'A logo e/ou o banner da sua loja já estão no ar.',
            timer: 1400,
            showConfirmButton: false
        });
    } catch (error) {
        console.error('Erro ao salvar identidade:', error.message);
        Swal.fire({
            icon: 'error',
            title: 'Erro ao salvar',
            text: error.message
        });
    } finally {
        btnSalvar.disabled = false;
        btnSalvar.textContent = 'Salvar Logo e Banner';
    }
}

document.addEventListener('DOMContentLoaded', iniciarPainelAdmin);
