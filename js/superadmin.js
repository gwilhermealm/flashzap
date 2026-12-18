const EMAIL_SUPER_ADMIN = 'wgtech035@gmail.com'; // <-- COLOQUE SEU E-MAIL AQUI
let todasAsLojas = [];

async function iniciarSuperAdmin() {
    const { data: { session }, error } = await db.auth.getSession();

    if (error || !session) {
        window.location.href = 'login.html';
        return;
    }

    // Bloqueia qualquer usuário que não seja você
    if (session.user.email.toLowerCase() !== EMAIL_SUPER_ADMIN.toLowerCase()) {
        await Swal.fire({
            icon: 'error',
            title: 'Acesso Restrito',
            text: 'Esta área é exclusiva da administração WG Tech.'
        });
        window.location.href = 'gerenciador.html';
        return;
    }

    document.getElementById('admin-email-logado').textContent = `Conectado como: ${session.user.email}`;
    await carregarLojas();
}

async function carregarLojas() {
    const { data: lojas, error } = await db
        .from('lojas')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Erro ao listar lojas:', error.message);
        Swal.fire({ icon: 'error', title: 'Erro', text: error.message });
        return;
    }

    todasAsLojas = lojas || [];
    atualizarMetricas(todasAsLojas);
    filtrarLojas();
}

function classificarStatusLoja(loja) {
    const agora = new Date();
    const expira = loja.trial_expira_em ? new Date(loja.trial_expira_em) : null;

    if (loja.plano_status === 'ativo') {
        if (expira && expira < agora) return 'expirado';
        return 'ativo';
    }

    if (loja.plano_status === 'trial') {
        if (expira && expira > agora) return 'trial';
        return 'expirado';
    }

    return 'expirado';
}

function atualizarMetricas(lojas) {
    let ativos = 0;
    let trial = 0;
    let expirados = 0;

    lojas.forEach(loja => {
        const st = classificarStatusLoja(loja);
        if (st === 'ativo') ativos++;
        else if (st === 'trial') trial++;
        else expirados++;
    });

    document.getElementById('metrica-total').textContent = lojas.length;
    document.getElementById('metrica-ativos').textContent = ativos;
    document.getElementById('metrica-trial').textContent = trial;
    document.getElementById('metrica-expirados').textContent = expirados;
}

function filtrarLojas() {
    const termo = document.getElementById('busca-loja').value.toLowerCase().trim();
    const filtroSt = document.getElementById('filtro-status').value;

    const filtradas = todasAsLojas.filter(loja => {
        const bateTexto =
            (loja.nome || '').toLowerCase().includes(termo) ||
            (loja.slug || '').toLowerCase().includes(termo) ||
            (loja.whatsapp || '').includes(termo);

        const st = classificarStatusLoja(loja);
        const bateStatus = filtroSt === 'TODOS' || st === filtroSt;

        return bateTexto && bateStatus;
    });

    renderizarTabelaLojas(filtradas);
}

function renderizarTabelaLojas(lojas) {
    const tbody = document.getElementById('tabela-lojas-body');

    if (lojas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 25px; color: #94a3b8;">Nenhuma loja encontrada.</td></tr>';
        return;
    }

    tbody.innerHTML = lojas.map(loja => {
        const st = classificarStatusLoja(loja);
        const labelStatus = st === 'ativo' ? 'ATIVO' : (st === 'trial' ? 'TRIAL' : 'EXPIRADO / BLOQ.');
        const classePill = st === 'ativo' ? 'status-ativo' : (st === 'trial' ? 'status-trial' : 'status-expirado');

        const dataExpira = loja.trial_expira_em
            ? new Date(loja.trial_expira_em).toLocaleDateString('pt-BR')
            : 'Sem data';

        const dataCriado = loja.created_at
            ? new Date(loja.created_at).toLocaleDateString('pt-BR')
            : '-';

        const zapLimpo = String(loja.whatsapp || '').replace(/\D/g, '');
        const zapDDI = zapLimpo.length <= 11 ? `55${zapLimpo}` : zapLimpo;
        const msgCobranca = encodeURIComponent(`Olá! Aqui é da WG Tech. Tudo bem com o catálogo da loja *${loja.nome}*?`);

        return `
            <tr>
                <td>
                    <strong>${loja.nome}</strong><br>
                    <span style="color: #94a3b8; font-size: 0.78rem;">/${loja.slug}</span>
                </td>
                <td>${loja.whatsapp || '-'}</td>
                <td><span class="status-pill ${classePill}">${labelStatus}</span></td>
                <td>${dataExpira}</td>
                <td>${dataCriado}</td>
                <td>
                    <div class="acoes-cell">
                        <button class="btn-acao btn-ativar" onclick="alterarPlanoLoja('${loja.id}', 'ativo', 30)" title="Ativar por 30 dias">
                            +30d Ativo
                        </button>
                        <button class="btn-acao btn-trial" onclick="alterarPlanoLoja('${loja.id}', 'trial', 7)" title="Liberar 7 dias de teste">
                            +7d Trial
                        </button>
                        <button class="btn-acao btn-bloquear" onclick="alterarPlanoLoja('${loja.id}', 'cancelado', 0)" title="Suspender loja">
                            Bloquear
                        </button>
                        ${zapLimpo ? `<a class="btn-acao btn-zap" href="https://wa.me/${zapDDI}?text=${msgCobranca}" target="_blank">WhatsApp</a>` : ''}
                        <a class="btn-acao btn-ver" href="catalogo.html?loja=${loja.slug}" target="_blank">Vitrine</a>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

async function alterarPlanoLoja(lojaId, novoStatus, diasAdicionar) {
    const novaData = new Date();
    if (diasAdicionar > 0) {
        novaData.setDate(novaData.getDate() + diasAdicionar);
    } else {
        novaData.setDate(novaData.getDate() - 1);
    }

    const { error } = await db
        .from('lojas')
        .update({
            plano_status: novoStatus,
            trial_expira_em: novaData.toISOString()
        })
        .eq('id', lojaId);

    if (error) {
        Swal.fire({ icon: 'error', title: 'Erro ao atualizar', text: error.message });
        return;
    }

    Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: `Status atualizado para ${novoStatus.toUpperCase()}!`,
        showConfirmButton: false,
        timer: 1500
    });

    await carregarLojas();
}

async function sairSuperAdmin() {
    await db.auth.signOut();
    window.location.href = 'login.html';
}

document.addEventListener('DOMContentLoaded', iniciarSuperAdmin);
