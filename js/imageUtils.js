/**
 * Converte qualquer imagem (File) para WebP redimensionada no navegador
 */
async function converterParaWebP(file, maxWidth = 1000, qualidade = 0.8) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = URL.createObjectURL(file);

    img.onload = () => {
      const canvas = document.createElement('canvas');
      let { width, height } = img;

      // Redimensiona mantendo a proporção se passar de maxWidth
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(img.src);
          if (blob) resolve(blob);
          else reject(new Error('Falha ao converter imagem para WebP'));
        },
        'image/webp',
        qualidade
      );
    };

    img.onerror = (err) => reject(err);
  });
}

/**
 * Faz upload na pasta isolada da loja: {lojaId}/{timestamp}-{random}.webp
 */
async function uploadImagemProduto(supabase, file, lojaId) {
  const webpBlob = await converterParaWebP(file);
  const nomeArquivo = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.webp`;
  const caminhoCompleto = `${lojaId}/${nomeArquivo}`;

  const { error: uploadError } = await supabase.storage
    .from('imagens_produtos')
    .upload(caminhoCompleto, webpBlob, {
      contentType: 'image/webp',
      cacheControl: '31536000', // Cache de 1 ano no navegador/CDN
      upsert: false
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage
    .from('imagens_produtos')
    .getPublicUrl(caminhoCompleto);

  return data.publicUrl;
}
