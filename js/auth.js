const EMAIL_DONO_SAAS = 'wgtech035@gmail.com'; // <-- COLOQUE SEU E-MAIL AQUI

async function verificarRedirecionamentoAuth() {
    const { data: { session } } = await db.auth.getSession();
    if (!session) return;
    await redirecionarPosLogin(session.user);
}

async function redirecionarPosLogin(user) {
    if (user.email && user.email.toLowerCase() === EMAIL_DONO_SAAS.toLowerCase()) {
        window.location.href = 'superadmin.html';
        return;
    }

    const { data: loja, error } = await db
        .from('lojas')
        .select('id, slug')
        .eq('owner_id', user.id)
        .maybeSingle();

    if (error) {
        console.error('Erro ao verificar loja:', error.message);
        return;
    }

    window.location.href = loja ? 'gerenciador.html' : 'cadastro.html?completar=1';
}

const formLogin = document.getElementById('form-login');
if (formLogin) {
    formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();

        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-senha').value;
        const btnEntrar = document.getElementById('btn-entrar');

        try {
            btnEntrar.disabled = true;
            btnEntrar.textContent = 'Entrando...';

            const { data, error } = await db.auth.signInWithPassword({ email, password });
            if (error) throw error;

            await redirecionarPosLogin(data.user);
        } catch (err) {
            Swal.fire({
                icon: 'error',
                title: 'Falha no acesso',
                text: err.message === 'Invalid login credentials'
                    ? 'E-mail ou senha incorretos.'
                    : err.message
            });
        } finally {
            btnEntrar.disabled = false;
            btnEntrar.textContent = 'Entrar no Painel';
        }
    });
}

async function entrarComGoogle() {
    const { error } = await db.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/login.html` }
    });

    if (error) {
        Swal.fire({ icon: 'error', title: 'Erro ao conectar com Google', text: error.message });
    }
}

document.addEventListener('DOMContentLoaded', verificarRedirecionamentoAuth);
