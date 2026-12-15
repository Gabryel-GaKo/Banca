// Dados no SQLite da conta autenticada. Importação e exportação continuam locais.
RR.Storage = {
  list() { return RR.Auth.request('levels'); },
  async save(data, id) {
    const row = id
      ? await RR.Auth.request('levels/' + id, data, 'PUT')
      : await RR.Auth.request('levels', data);
    return row.id;
  },
  rename(id, name) { return RR.Auth.request('levels/' + id, {name}, 'PATCH'); },
  duplicate(data) { return this.save({...data, name: data.name + ' (cópia)'}); },
  remove(id) { return RR.Auth.request('levels/' + id, undefined, 'DELETE'); },
  exportJSON(data) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = (data.name || 'fase').replace(/[^\w\-]+/g, '_') + '.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  importFile(file) { return file.text().then(t => RR.Level.validate(JSON.parse(t))); }   // Promise<LevelData>
};
