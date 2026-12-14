// Alterna o tamanho dos cards de produto: pequeno, médio ou grande
(function () {
    const CHAVE = 'kr-store-tamanho-cards';
    const TAMANHOS = ['pequeno', 'medio', 'grande'];
    const seletor = document.getElementById('tamanho-cards');

    function aplicarTamanho(tamanho) {
        TAMANHOS.forEach(t => document.body.classList.toggle('cards-' + t, t === tamanho));
        seletor.value = tamanho;
    }

    // lembra a escolha do cliente (o try evita erro se o navegador bloquear)
    function lerTamanho() {
        try {
            const salvo = localStorage.getItem(CHAVE);
            return TAMANHOS.includes(salvo) ? salvo : 'grande';
        } catch (e) {
            return 'grande';
        }
    }

    seletor.addEventListener('change', () => {
        aplicarTamanho(seletor.value);
        try { localStorage.setItem(CHAVE, seletor.value); } catch (e) {}
    });

    aplicarTamanho(lerTamanho());
})();
