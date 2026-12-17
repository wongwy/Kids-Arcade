/* Shared browser client. Authorization is enforced in setup.sql, not by the UI. */
window.Academy = (() => {
  const cfg = window.ACADEMY_CONFIG || {};
  let client = null;
  if (window.supabase && /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/i.test(cfg.url || '') &&
      (cfg.key?.startsWith('sb_publishable_') || cfg.key?.startsWith('eyJ'))) {
    let allowed = true;
    if (cfg.key.startsWith('eyJ')) {
      try { allowed = JSON.parse(atob(cfg.key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role === 'anon'; }
      catch { allowed = false; }
    }
    if (allowed) client = supabase.createClient(cfg.url, cfg.key, {auth:{storageKey:'chinese-academy-auth-v11',detectSessionInUrl:false}});
  }
  const check = r => { if (r.error) throw r.error; return r.data; };
  async function session(role) {
    if (!client) return null;
    const {data,error} = await client.auth.getSession();
    if (error) throw error;
    if (!data.session) return null;
    const user = data.session.user;
    const family = check(await client.from('academy_family').select('student_id,parent_id').eq(role === 'student'?'student_id':'parent_id',user.id).maybeSingle());
    if (!family) throw Error('This account is not registered for this screen. Sign out and use the correct account.');
    return {user, family};
  }
  async function login(email,password,role) {
    if (!client) throw Error('Cloud is not configured. Ask Daddy to finish setup.');
    check(await client.auth.signInWithPassword({email,password}));
    return await session(role);
  }
  async function logout(){ if(client) check(await client.auth.signOut({scope:'local'})); }
  async function submissions(student){ return check(await client.from('academy_submissions').select('*').eq('student_id',student).order('lesson_date',{ascending:false})); }
  async function upload(path,blob){ return check(await client.storage.from('academy-homework').upload(path,blob,{contentType:blob.type.split(';')[0],upsert:false,cacheControl:'0'})); }
  async function download(path){ return check(await client.storage.from('academy-homework').download(path)); }
  async function submit(date,revision,photo,audio){ return check(await client.rpc('academy_submit',{p_date:date,p_revision:revision,p_photo:photo,p_audio:audio})); }
  async function feedback(student,date,revision,message){ return check(await client.rpc('academy_feedback',{p_student:student,p_date:date,p_revision:revision,p_message:message})); }
  return {client,session,login,logout,submissions,upload,download,submit,feedback};
})();
