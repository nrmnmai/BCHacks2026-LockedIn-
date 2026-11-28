import React, { useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Candidate, fieldOf, POOL, Role, Skill, SKILLS, TRAIT_HINTS, TRAITS, Trait } from '../data';
import { matchRole } from '../match';
import { useStore } from '../store';
import { AppShell, Btn, C, Chip, Grid, Mini, s, ScoreBadge, useLayout, Press } from '../ui';

type Tab = 'roles' | 'candidates' | 'culture';

export default function BusinessApp() {
  const { myBiz, myRoles, applications, leave } = useStore();
  const [tab, setTab] = useState<Tab>('roles');
  if (!myBiz) return null;
  const newApps = applications.filter((a) => a.status === 'new' && myRoles.some((r) => r.id === a.roleId)).length;

  return (
    <AppShell
      tab={tab}
      setTab={setTab}
      onLogo={leave}
      headerRight={
        <View style={s.pill}>
          <Text style={s.pillText}>
            {myBiz.logo} {myBiz.name}
          </Text>
        </View>
      }
      sidebarFooter={
        <View style={[s.card, { marginTop: 0, padding: 14 }]}>
          <Text style={{ fontSize: 26 }}>{myBiz.logo}</Text>
          <Text style={{ color: C.text, fontWeight: '800', marginTop: 4 }}>{myBiz.name}</Text>
          <Text style={s.dim}>
            {fieldOf(myBiz.field).emoji} {fieldOf(myBiz.field).name} · {myRoles.length} open role{myRoles.length === 1 ? '' : 's'}
          </Text>
        </View>
      }
      nav={[
        { id: 'roles', icon: '📋', label: 'Roles' },
        { id: 'candidates', icon: '🎯', label: 'Candidates', badge: newApps || undefined },
        { id: 'culture', icon: '🏢', label: 'Team Culture', short: 'Culture' },
      ]}
    >
      {tab === 'roles' && <Roles goCandidates={() => setTab('candidates')} />}
      {tab === 'candidates' && <Candidates />}
      {tab === 'culture' && <Culture />}
    </AppShell>
  );
}

function Roles({ goCandidates }: { goCandidates: () => void }) {
  const { myRoles, addRole } = useStore();
  const { isDesktop } = useLayout();
  const [adding, setAdding] = useState(myRoles.length === 0);
  const [title, setTitle] = useState('');
  const [pay, setPay] = useState('');
  const [blurb, setBlurb] = useState('');
  const [req, setReq] = useState<Partial<Record<Skill, number>>>({});

  const bump = (k: Skill) =>
    setReq((r) => {
      const next = ((r[k] ?? 0) + 1) % 6;
      const copy = { ...r };
      if (next === 0) delete copy[k];
      else copy[k] = next;
      return copy;
    });

  const valid = title.trim() && Object.keys(req).length > 0;

  const list = (
    <View>
      {myRoles.length === 0 && !adding && <Text style={[s.text, { marginTop: 16 }]}>No roles yet.</Text>}
      {myRoles.map((r) => (
        <View key={r.id} style={s.card}>
          <Text style={[s.h2, { marginTop: 0 }]}>{r.title}</Text>
          <Text style={s.dim}>{r.pay || 'Pay not listed'}</Text>
          <Text style={[s.text, { marginTop: 6 }]}>{r.blurb}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            {Object.entries(r.skills).map(([k, v]) => (
              <View key={k} style={{ backgroundColor: C.card2, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Text style={{ color: C.dim, fontSize: 12, fontWeight: '700' }}>
                  {k} · L{v}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ))}
      {myRoles.length > 0 && (
        <>
          <Btn label="See ranked candidates →" onPress={goCandidates} />
          {!adding && <Btn label="+ Add another role" kind="ghost" onPress={() => setAdding(true)} />}
        </>
      )}
    </View>
  );

  const form = adding && (
    <View style={s.card}>
      <Text style={[s.h2, { marginTop: 0 }]}>New role</Text>
      <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="Job title" placeholderTextColor={C.dim} />
      <TextInput style={s.input} value={pay} onChangeText={setPay} placeholder="Pay (e.g. $60-75k)" placeholderTextColor={C.dim} />
      <TextInput
        style={[s.input, { minHeight: 70 }]}
        value={blurb}
        onChangeText={setBlurb}
        placeholder="What will they do day to day?"
        placeholderTextColor={C.dim}
        multiline
      />
      <Text style={[s.dim, { marginTop: 14 }]}>Tap a skill to set the level this role needs (L1-L5). Tap again to raise it.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        {SKILLS.map((k) => (
          <Chip key={k} label={req[k] ? `${k} · L${req[k]}` : k} active={!!req[k]} onPress={() => bump(k)} />
        ))}
      </View>
      <Btn
        label="Post role"
        disabled={!valid}
        onPress={() => {
          addRole({ title: title.trim(), pay: pay.trim(), blurb: blurb.trim() || 'No description yet.', skills: req });
          setTitle('');
          setPay('');
          setBlurb('');
          setReq({});
          setAdding(false);
        }}
      />
      {myRoles.length > 0 && <Btn label="Cancel" kind="ghost" onPress={() => setAdding(false)} />}
    </View>
  );

  return (
    <View>
      <Text style={s.h1}>Your roles</Text>
      <Text style={s.dim}>Say what the job really needs. We rank people who actually have it.</Text>
      {isDesktop ? (
        <View style={{ flexDirection: 'row', gap: 24, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>{list}</View>
          {form && <View style={{ flex: 1 }}>{form}</View>}
        </View>
      ) : (
        <>
          {list}
          {form}
        </>
      )}
    </View>
  );
}

function Candidates() {
  const { myBiz, myRoles, applications, respond, reachOut, contacted } = useStore();
  const { isDesktop } = useLayout();
  const [roleId, setRoleId] = useState<string | undefined>(myRoles[0]?.id);
  const role: Role | undefined = myRoles.find((r) => r.id === roleId) ?? myRoles[0];

  const ranked = useMemo(() => {
    if (!role || !myBiz) return [];
    return POOL.map((c) => ({ c, m: matchRole(c, role.skills, myBiz) })).sort((a, b) => b.m.score - a.m.score);
  }, [role, myBiz]);

  if (!role || !myBiz) {
    return (
      <View>
        <Text style={s.h1}>Candidates</Text>
        <Text style={[s.text, { marginTop: 12 }]}>Post a role first and your ranked candidates appear here.</Text>
      </View>
    );
  }

  const apps = applications.filter((a) => a.roleId === role.id);

  return (
    <View>
      <Text style={s.h1}>Candidates</Text>
      <Text style={s.dim}>Ranked by skills and fit with your team. Only people open to work appear.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
        {myRoles.map((r) => (
          <Chip key={r.id} label={r.title} active={r.id === role.id} onPress={() => setRoleId(r.id)} />
        ))}
      </View>

      {apps.length > 0 && (
        <>
          <Text style={s.section}>📥 Locked in on this role</Text>
          <Grid cols={isDesktop ? 2 : 1}>
            {apps.map((a) => (
              <View key={a.id} style={[s.card, a.status === 'new' && { borderColor: C.lime }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.h2, { marginTop: 0 }]}>{a.candidateName}</Text>
                    <Text style={s.dim}>Locked in on {role.title}</Text>
                  </View>
                  <ScoreBadge score={a.score} />
                </View>
                {a.status === 'new' ? (
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Btn label="Pass" kind="ghost" flex={1} onPress={() => respond(a.id, 'passed')} />
                    <Btn label="Interested" flex={2} onPress={() => respond(a.id, 'interested')} />
                  </View>
                ) : (
                  <Text style={[s.dim, { marginTop: 10, color: a.status === 'interested' ? C.lime : C.dim }]}>
                    {a.status === 'interested' ? '✅ You replied: interested' : 'You replied: passed (with feedback)'}
                  </Text>
                )}
              </View>
            ))}
          </Grid>
        </>
      )}

      <Text style={s.section}>🌟 Open to work</Text>
      <Grid cols={isDesktop ? 2 : 1}>
        {ranked.map(({ c, m }) => (
          <PoolCard key={c.id} c={c} m={m} done={contacted.includes(`${c.id}:${role.id}`)} onReach={() => reachOut(c, role)} />
        ))}
      </Grid>
    </View>
  );
}

function PoolCard({ c, m, done, onReach }: { c: Candidate; m: ReturnType<typeof matchRole>; done: boolean; onReach: () => void }) {
  return (
    <View style={s.card}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
          <Text style={{ color: C.text, fontWeight: '900' }}>{c.name.charAt(0)}</Text>
        </View>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={[s.h2, { marginTop: 0 }]}>{c.name}</Text>
          <Text style={s.dim}>{c.headline}</Text>
        </View>
        <ScoreBadge score={m.score} />
      </View>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
        <Mini label="Skills" v={m.skillScore} />
        <Mini label="Team fit" v={m.cultureScore ?? 0} />
      </View>
      {m.strengths.length > 0 && <Text style={[s.dim, { marginTop: 10 }]}>💪 {m.strengths.join(' · ')}</Text>}
      {m.gaps.length > 0 && (
        <Text style={[s.dim, { marginTop: 4, color: C.warn }]}>Gaps: {m.gaps.map((g) => `${g.skill} (L${Math.floor(g.have)}/${g.need})`).join(', ')}</Text>
      )}
      {done ? (
        <Text style={[s.dim, { marginTop: 12, color: C.lime }]}>✅ Intro sent (demo). They opted in to hear from businesses.</Text>
      ) : (
        <Btn label="Reach out" onPress={onReach} />
      )}
    </View>
  );
}

function Culture() {
  const { myBiz, setBizTrait } = useStore();
  const { isDesktop } = useLayout();
  if (!myBiz) return null;
  return (
    <View>
      <Text style={s.h1}>Team culture</Text>
      <Text style={[s.dim, { maxWidth: 640 }]}>Describe how your team really works. Candidates are matched against this, so honesty means fewer bad hires.</Text>
      <Grid cols={isDesktop ? 2 : 1}>
        <View style={s.card}>
          <Text style={{ fontSize: 34 }}>{myBiz.logo}</Text>
          <Text style={s.h2}>{myBiz.name}</Text>
          <Text style={s.dim}>{myBiz.location}</Text>
          <Text style={[s.text, { marginTop: 8 }]}>{myBiz.about}</Text>
        </View>
        <View style={s.card}>
          {TRAITS.map((t: Trait) => (
            <View key={t} style={{ marginBottom: 16 }}>
              <Text style={s.text}>{t}</Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={[s.dim, { fontSize: 11 }]}>{TRAIT_HINTS[t][0]}</Text>
                <Text style={[s.dim, { fontSize: 11 }]}>{TRAIT_HINTS[t][1]}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                {[1, 2, 3, 4, 5].map((v) => (
                  <Press
                    key={v}
                    onPress={() => setBizTrait(t, v)}
                    style={[s.dot, { flex: 1 }, myBiz.traits[t] === v && { backgroundColor: C.lime, borderColor: C.lime }]}
                  >
                    <Text style={{ color: myBiz.traits[t] === v ? '#0B0D10' : C.dim, fontWeight: '700' }}>{v}</Text>
                  </Press>
                ))}
              </View>
            </View>
          ))}
        </View>
      </Grid>
    </View>
  );
}
