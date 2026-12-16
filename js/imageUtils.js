// Converte e redimensiona uma imagem usando Canvas
function processarImagemCanvas(arquivo, maxWidth, formato = 'image/webp', qualidade = 0.85) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let largura = img.width;
                let altura = img.height;

                if (largura > maxWidth) {
                    altura = Math.round((altura * maxWidth) / largura);
                    largura = maxWidth;
                }

                const canvas = document.createElement('canvas');
                canvas.width = largura;
                canvas.height = altura;

                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, largura, altura);

                canvas.toBlob((blob) => {
                    if (!blob) {
                        reject(new Error('Falha ao converter imagem.'));
                        return;
                    }
                    resolve(blob);
                }, formato, qualidade);
            };
            img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
            img.src = e.target.result;
        };
        leitor.onerror = () => reject(new Error('Erro ao ler o arquivo.'));
        leitor.readAsDataURL(arquivo);
    });
}

// 1. Upload de Foto de Produto (WebP até 800px)
async function uploadImagemProduto(db, arquivo, lojaId) {
    const blobWebp = await processarImagemCanvas(arquivo, 800, 'image/webp', 0.82);
    const nomeArquivo = `${lojaId}/produtos/${Date.now()}_${Math.random().toString(36).substring(2, 7)}.webp`;

    const { error } = await db.storage
        .from('imagens_produtos')
        .upload(nomeArquivo, blobWebp, {
            contentType: 'image/webp',
            upsert: false
        });

    if (error) throw error;

    const { data } = db.storage.from('imagens_produtos').getPublicUrl(nomeArquivo);
    return data.publicUrl;
}

// 2. Upload de Logo da Loja (PNG até 400px para preservar transparência)
async function uploadLogoLoja(db, arquivo, lojaId) {
    const blobPng = await processarImagemCanvas(arquivo, 400, 'image/png', 0.92);
    const nomeArquivo = `${lojaId}/identidade/logo_${Date.now()}.png`;

    const { error } = await db.storage
        .from('imagens_produtos')
        .upload(nomeArquivo, blobPng, {
            contentType: 'image/png',
            upsert: true
        });

    if (error) throw error;

    const { data } = db.storage.from('imagens_produtos').getPublicUrl(nomeArquivo);
    return data.publicUrl;
}

// 3. Upload de Banner da Loja (WebP até 1808px)
async function uploadBannerLoja(db, arquivo, lojaId) {
    const blobWebp = await processarImagemCanvas(arquivo, 1808, 'image/webp', 0.85);
    const nomeArquivo = `${lojaId}/identidade/banner_${Date.now()}.webp`;

    const { error } = await db.storage
        .from('imagens_produtos')
        .upload(nomeArquivo, blobWebp, {
            contentType: 'image/webp',
            upsert: true
        });

    if (error) throw error;

    const { data } = db.storage.from('imagens_produtos').getPublicUrl(nomeArquivo);
    return data.publicUrl;
}

// Extrai o caminho interno do Storage a partir da URL pública (para apagar arquivos antigos)
function extrairCaminhoStorage(urlPublica) {
    if (!urlPublica || typeof urlPublica !== 'string') return null;
    const marcador = '/imagens_produtos/';
    const indice = urlPublica.indexOf(marcador);
    if (indice === -1) return null;
    return decodeURIComponent(urlPublica.substring(indice + marcador.length));
}
