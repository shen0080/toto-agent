/* Talks to the member database. window.Members stays undefined while accounts are switched off. */
if (window.TOTO_ACCOUNTS) {
  const {url, key, providers, chat} = window.TOTO_ACCOUNTS;
  // The home page only needs the public ranking, so it doesn't load the sign-in library.
  window.Members = {
    providers,
    top: () => fetch(`${url}/rest/v1/rpc/top_members`, {method: 'POST', headers: {apikey: key, 'Content-Type': 'application/json'}, body: '{}'}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); })
  };
  if (window.supabase) {
    const db = supabase.createClient(url, key), page = location.origin + location.pathname;
    const got = ({data, error}) => { if (error) throw Error(error.message); return data; };
    Object.assign(window.Members, {
      ready: async () => !!(await db.auth.getSession()).data.session,
      onChange: f => db.auth.onAuthStateChange((event) => { if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(f); }),
      withProvider: async p => got(await db.auth.signInWithOAuth({provider: p, options: {redirectTo: page}})),
      sendCode: async email => got(await db.auth.signInWithOtp({email, options: {emailRedirectTo: page}})),
      checkCode: async (email, token) => got(await db.auth.verifyOtp({email, token, type: 'email'})),
      signOut: async () => got({data: null, ...await db.auth.signOut()}),
      me: async () => {
        const [profile, methods, tickets] = await Promise.all([db.from('profiles').select('display_name,bazi,luck').maybeSingle(), db.from('methods').select('id,name,rules,replay_wins').is('retired_at', null).order('id'),
          db.from('tickets').select('method_id,draw,date,numbers,cost,matches,prize').order('draw', {ascending: false}).limit(1000)]).then(r => r.map(got));
        const email = (await db.auth.getSession()).data.session?.user.email;
        return {email, name: profile?.display_name, bazi: profile?.bazi, luck: profile?.luck, methods: methods.map(m => ({...m, tickets: tickets.filter(t => t.method_id === m.id)}))};
      },
      setName: async (name, adult) => got(await db.rpc('set_profile', {p_name: name, p_adult: adult})),
      add: async (name, rules) => got(await db.rpc('add_method', {p_name: name, p_rules: rules})),
      rename: async (id, name) => got(await db.rpc('rename_method', {p_id: id, p_name: name})),
      retire: async id => got(await db.rpc('retire_method', {p_id: id})),
      setBazi: async (pillars, luck) => got(await db.rpc('set_bazi', {p_pillars: pillars, p_luck: luck})),
      deleteMe: async () => { got(await db.rpc('delete_me')); await db.auth.signOut({scope: 'local'}); },
      chat: chat && (async messages => {
        const {data, error} = await db.functions.invoke('agent-chat', {body: {messages}});
        if (error) throw Error((await error.context?.json?.().catch(() => null))?.error || "The agent can't answer right now.");
        return data;
      })
    });
  }
}
