/* ALMACENAMIENTO: Supabase, manteniendo una copia local para recuperar borradores anteriores. */
const fpLocalDrafts = () => {
  const saved = L('fp_cloud_saved') || {};
  return Object.values(L('fp_f') || {}).filter(f => f && f.slug && !saved[f.slug]);
};
const db = {
  async get(s) {
    if (sb) {
      const { data, error } = await sb.from('forms').select('data').eq('slug', s).maybeSingle();
      if (error) { console.error('Error al consultar el formulario', error.message); return null }
      if (data && data.data) return data.data;
      return user ? fpLocalDrafts().find(f => f.slug === s) || null : null;
    }
    return (L('fp_f') || {})[s] || null;
  },
  async put(f) {
    if (sb) {
      if (!user) throw new Error('Inicia sesión para publicar el formulario.');
      const { error } = await sb.from('forms').upsert({ slug: f.slug, data: f, owner: user.id });
      if (error) throw error;
      const saved = L('fp_cloud_saved') || {};
      saved[f.slug] = true;
      S('fp_cloud_saved', saved);
    } else {
      const a = L('fp_f') || {}; a[f.slug] = f; S('fp_f', a);
    }
  },
  async all() {
    if (sb) {
      const { data, error } = await sb.from('forms').select('data').eq('owner', user.id);
      if (error) throw error;
      const remote = (data || []).map(r => r.data);
      return [...remote, ...fpLocalDrafts().filter(f => !remote.some(r => r.slug === f.slug))];
    }
    return Object.values(L('fp_f') || {});
  },
  async add(s, d) {
    if (sb) {
      const { error } = await sb.from('responses').insert({ slug: s, data: d });
      if (error) throw error;
    } else {
      const a = L('fp_r_' + s) || []; a.push({ t: new Date().toISOString(), d }); S('fp_r_' + s, a);
    }
  },
  async n(s) {
    if (sb) {
      const { data } = await sb.rpc('resp_count', { s }); return data || 0;
    }
    return (L('fp_r_' + s) || []).length;
  },
  async res(s) {
    if (sb) {
      const { data, error } = await sb.from('responses').select('created_at,data').eq('slug', s).order('created_at');
      if (error) throw error;
      return (data || []).map(r => ({ t: r.created_at, d: r.data }));
    }
    return L('fp_r_' + s) || [];
  }
};
/* Elimina un formulario y todas sus respuestas. Supabase aplica el borrado en cascada. */
db.del = async s => {
  if (sb) {
    const { error } = await sb.from('forms').delete().eq('slug', s);
    if (error) throw error;
    const saved = L('fp_cloud_saved') || {}; saved[s] = true; S('fp_cloud_saved', saved);
  } else {
    const a = L('fp_f') || {}; delete a[s]; S('fp_f', a); localStorage.removeItem('fp_r_' + s);
  }
};
