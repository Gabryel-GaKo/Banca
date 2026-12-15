window.RR = window.RR || {};
RR.Auth = {
  isUnlocked() { return !!sessionStorage.getItem('rr_token'); },
  async request(path, data, method = data ? 'POST' : 'GET') {
    const headers = {};
    const token = sessionStorage.getItem('rr_token');
    if (token) headers.Authorization = 'Bearer ' + token;
    if (data) headers['Content-Type'] = 'application/json';
    let response;
    try {
      response = await fetch('http://127.0.0.1:8000/api/' + path, {
        method, headers, body: JSON.stringify(data),
        signal: AbortSignal.timeout(8000)
      });
    } catch {
      throw new Error('Servidor indisponível. Execute Iniciar.bat e tente novamente.');
    }
    const result = await response.json().catch(() => ({}));
    if (response.status === 401 && path !== 'login') {
      sessionStorage.removeItem('rr_token');
      throw new Error('Sessão encerrada. Abra o construtor e entre novamente.');
    }
    if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : 'Erro do servidor. Tente novamente.');
    return result;
  },
  async enter(mode, username, password) {
    const result = await this.request(mode, {username, password});
    if (!result.token) throw new Error('Reinicie o servidor usando a versão atualizada.');
    this.username = result.username;
    sessionStorage.setItem('rr_token', result.token);
  },
  async valid() {
    if (!this.isUnlocked()) return false;
    try { this.username = (await this.request('session')).username; return true; }
    catch { sessionStorage.removeItem('rr_token'); return false; }
  },
  lock() {
    this.request('logout', {}).catch(() => {});
    sessionStorage.removeItem('rr_token');
  }
};
