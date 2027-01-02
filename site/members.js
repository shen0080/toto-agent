/* Talks to the member database. window.Members stays undefined while accounts are switched off. */
if (window.TOTO_ACCOUNTS) {
  const {url, key, providers, chat, google} = window.TOTO_ACCOUNTS;
  const FOUR = window.SITE_SIDE === '4d', tail = FOUR ? '_4d' : '';      // the 4D side has its own methods, tickets and ranking
  // The home page only needs the public ranking, so it doesn't load the sign-in library.
  const open = (name, ask = {}) => fetch(`${url}/rest/v1/rpc/${name}`, {method: 'POST', headers: {apikey: key, 'Content-Type': 'application/json'}, body: JSON.stringify(ask)}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
  let bars;
  window.Members = {
    providers,
    gut: {stats: () => open('gut_stats' + tail)},
    top: game => open('top_past', {p_game: game || (FOUR ? '4d' : 'toto')}),      // game: one outside Singapore, by its id in games.js
    // The best of the site's own methods on past draws, for each bet type of each game: shown beside a member's own result.
    bars: () => bars ||= fetch(`${url}/rest/v1/past_bars?select=game,bet,method,wins,luck,beats`, {headers: {apikey: key}}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).catch(e => { bars = null; throw e; })
  };
  if (window.supabase) {
    const db = supabase.createClient(url, key), page = new URL('methods.html', location.href).href;      // the one address sign-in providers may return to; side.js knows who started on the 4D side
    const got = ({data, error}) => { if (error) throw Error(error.message); return data; };
    Object.assign(window.Members, {
      ready: async () => !!(await db.auth.getSession()).data.session,
      onChange: f => db.auth.onAuthStateChange((event) => { if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(f); }),
      withProvider: async p => got(await db.auth.signInWithOAuth({provider: p, options: {redirectTo: page}})),
      google, withGoogle: async (token, nonce) => got(await db.auth.signInWithIdToken({provider: 'google', token, nonce})),      // the answer of Google's own button (methods.js)
      sendCode: async email => got(await db.auth.signInWithOtp({email, options: {emailRedirectTo: page}})),
      checkCode: async (email, token) => got(await db.auth.verifyOtp({email, token, type: 'email'})),
      // This browser only. Without 'local' it ends every login of the member, their connected agents' too.
      signOut: async () => got({data: null, ...await db.auth.signOut({scope: 'local'})}),
      me: async () => {
        const [profile, methods, tickets, other, early] = await Promise.all([db.from('profiles').select('display_name,bazi,luck,owner,moderator').maybeSingle(), db.from('methods' + tail).select('id,name,rules,past,created_at').is('retired_at', null).order('id'),
          db.from('tickets' + tail).select('method_id,draw,date,cost,prize,' + (FOUR ? 'number,bet,hits' : 'numbers,matches')).order('draw', {ascending: false}).limit(1000),
          db.from(FOUR ? 'methods' : 'methods_4d').select('name,rules').is('retired_at', null),
          db.from('methods' + tail).select('created_at').not('retired_at', 'is', null).gt('created_at', new Date(Date.now() - 864e5).toISOString()).order('created_at')]).then(r => r.map(got));
        const email = (await db.auth.getSession()).data.session?.user.email;
        return {email, name: profile?.display_name, staff: !!(profile?.owner || profile?.moderator), bazi: profile?.bazi, luck: profile?.luck, early: early.map(m => m.created_at), elsewhere: other.filter(m => Object.keys(m.rules.weights).some(k => /^(my_bazi|bazi_)/.test(k)) || /['"](my_bazi|bazi_\w+)['"]/.test(m.rules.code || '')).map(m => m.name), methods: methods.map(m => ({...m, tickets: tickets.filter(t => t.method_id === m.id)}))};
      },
      // The numbers and scores of the member's current methods in one game outside Singapore, newest first.
      abroad: async (game, ids) => { const out = []; for (;;) { const page = got(await db.from('tickets' + tail + '_abroad').select('method_id,draw,date,cost,prize,' + (FOUR ? 'number,bet,hits' : 'numbers,matches')).eq('game', game).in('method_id', ids).order('draw', {ascending: false}).order('method_id').range(out.length, out.length + 999)); out.push(...page); if (page.length < 1000) return out; } },
      // {method id: its result on past draws}, for those that have one.
      past: async ids => Object.fromEntries(got(await db.from('methods' + tail).select('id,past').in('id', ids).not('past', 'is', null)).map(m => [m.id, m.past])),
      usernameFree: async name => got(await db.rpc('username_free', {p_name: name})),
      setName: async (name, adult) => got(await db.rpc('set_profile', {p_name: name, p_adult: adult})),
      add: async (name, rules) => got(await db.rpc('add_method' + tail, {p_name: name, p_rules: rules})),
      rename: async (id, name) => got(await db.rpc('rename_method' + tail, {p_id: id, p_name: name})),
      retire: async id => got(await db.rpc('retire_method' + tail, {p_id: id})),
      setBazi: async (pillars, luck) => got(await db.rpc('set_bazi', {p_pillars: pillars, p_luck: luck})),
      forum: {
        topics: async (category, before) => got(await db.rpc('forum_topics', {p_category: category || null, p_before: before || null})),
        read: async (topic, after) => got(await db.rpc('forum_read', {p_topic: topic, p_after: after || 0})),
        post: async (topic, category, title, body) => got(await db.rpc('forum_post', {p_topic: topic, p_category: category, p_title: title, p_body: body})),
        remove: async id => got(await db.rpc('forum_delete', {p_id: id})),
        report: async id => got(await db.rpc('forum_report', {p_id: id})),
        reported: async () => got(await db.rpc('forum_reported')),
        moderate: async (id, what) => got(await db.rpc('forum_moderate', {p_id: id, p_do: what}))
      },
      // The owner's page (owner.js). The database answers these for the owner and moderators only.
      owner: {
        overview: async () => got(await db.rpc('owner_overview')),
        visits: async () => got(await db.rpc('owner_visits')),
        members: async (search, skip) => got(await db.rpc('owner_members', {p_search: search || '', p_skip: skip || 0})),
        methods: async skip => got(await db.rpc('owner_methods', {p_skip: skip || 0})),
        posts: async before => got(await db.rpc('owner_posts', {p_before: before || null})),
        member: async (id, what) => got(await db.rpc('owner_member', {p_user: id, p_do: what})),
        erase: async id => got(await db.rpc('owner_erase', {p_id: id})),
        private: async before => got(await (before ? db.rpc('owner_private_older', {p_before: before}) : db.rpc('owner_private')))      // refused for everyone but the owner and moderators
      },
      gut: {
        ...window.Members.gut,
        mine: async () => {
          const [profile, picks, draws] = await Promise.all([db.from('profiles').select('display_name,bazi').maybeSingle(), db.from('gut_picks' + tail).select((FOUR ? 'number' : 'numbers') + ',draw,locked_at,matches').order('draw', {ascending: false}).limit(1000), db.from('gut_draws' + tail).select('draw,date,win').order('draw', {ascending: false}).limit(1000)]).then(r => r.map(got));
          const digits = n => n && [...n].map(Number), by = Object.fromEntries(draws.map(d => [d.draw, FOUR ? {...d, win: digits(d.win)} : d]));      // a 4D number as its four digits
          return {name: profile?.display_name, bazi: profile?.bazi, picks: picks.map(p => ({...by[p.draw], ...p, ...(FOUR && {numbers: digits(p.number)})}))};
        },
        save: async (draw, numbers) => got(await (FOUR ? db.rpc('save_gut_4d', {p_draw: draw, p_number: numbers.join('')}) : db.rpc('save_gut', {p_draw: draw, p_numbers: numbers})))
      },
      // The member's own record of real bets (tracker.js), with their methods on both sides, retired ones too, for the names.
      bets: {
        mine: async () => {
          const bets = async () => { const out = []; for (;;) { const page = got(await db.from('bets').select('id,game,draw,date,method,method_name,changed,bet,numbers,units,cost,created_at,removed_at').order('id').range(out.length, out.length + 999)); out.push(...page); if (page.length < 1000) return out; } };
          const [profile, a, b, list] = await Promise.all([db.from('profiles').select('display_name,bazi,luck').maybeSingle().then(got), db.from('methods').select('id,name,rules,retired_at').order('id').then(got), db.from('methods_4d').select('id,name,rules,retired_at').order('id').then(got), bets()]);
          return {name: profile?.display_name, bazi: profile?.bazi, luck: profile?.luck, methods: {toto: a, '4d': b}, bets: list.filter(x => !x.removed_at), removed: list.filter(x => x.removed_at)};
        },
        add: async b => got(await db.rpc('add_bet', {p_game: b.game, p_draw: b.draw, p_date: b.date, p_method: b.method, p_changed: b.changed, p_bet: b.bet, p_numbers: b.numbers, p_units: b.units})),
        remove: async id => got(await db.rpc('remove_bet', {p_id: id}))
      },
      // Members' own AI agents: the Allow page (allow.js) and the list on the account page.
      agents: {
        asks: async id => got(await db.auth.oauth.getAuthorizationDetails(id)),
        answer: async (id, yes) => got(await db.auth.oauth[yes ? 'approveAuthorization' : 'denyAuthorization'](id, {skipBrowserRedirect: true})),
        list: async () => got(await db.auth.oauth.listGrants()),
        disconnect: async clientId => { got(await db.auth.oauth.revokeGrant({clientId})); await db.rpc('choose_for_agent', {p_client: clientId}).then(got).catch(() => {}); },      // an old choice opens nothing by itself
        // What the member lets each agent use beyond the basics: {client id: {manage, bets, bazi}}.
        choices: async () => Object.fromEntries(got(await db.from('agent_choices').select('client_id,manage,bets,bazi')).map(c => [c.client_id, c])),
        choose: async (clientId, c) => got(await db.rpc('choose_for_agent', {p_client: clientId, p_manage: c.manage, p_bets: c.bets, p_bazi: c.bazi}))
      },
      deleteMe: async () => { got(await db.rpc('delete_me')); await db.auth.signOut({scope: 'local'}); },
      // An idea in the member's words, made into a formula by the AI. check throws if the formula can't run; then the AI gets one more try.
      formula: chat && !FOUR && (async (messages, check) => {
        for (let again = false; ; again = true) {
          const {data: a, error} = await db.functions.invoke('agent-chat', {body: {messages: messages.slice(-5), want: 'formula'}});
          if (error) throw Error((await error.context?.json?.().catch(() => null))?.error || "The AI can't answer right now. Please try again in a minute.");
          if (!a.code) return a;
          try { check(a.code); return a; } catch (e) {
            if (again) throw Error(L(`The AI's formula didn't run, even after a second try: ${e.message} Please describe the idea more simply.`, `人工智能写的公式两次都无法运行：${e.message} 请把想法说得简单一些。`));
            messages = [...messages, {role: 'assistant', content: JSON.stringify(a)}, {role: 'user', content: `The formula can't run: ${e.message.slice(0, 300)} Correct it and answer with the whole JSON object again. Keep to the idea, and make it lighter if it takes too many steps.`}];
          }
        }
      }),
      chat: chat && (async messages => {
        const {data, error} = await db.functions.invoke('agent-chat', {body: FOUR ? {messages, game: '4d'} : {messages}});
        if (error) throw Error((await error.context?.json?.().catch(() => null))?.error || "The agent can't answer right now.");
        return data;
      })
    });
  }
}
