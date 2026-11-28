import React, { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { FIELDS, FieldId } from '../data';
import { DEFAULT_TRAITS, useStore } from '../store';
import { Btn, C, Chip, glow, Logo, s, textGlow, useLayout, Press } from '../ui';

const LOGOS = ['🏢', '🏥', '🛠️', '🎨', '☕', '📦', '🌱', '🚀'];

const FEATURES = [
  { icon: '✅', title: 'Daily grind', text: 'A 5-minute to-do list built from your weakest skills. LeetCode, SBAR handoffs, sales objections, safety drills.' },
  { icon: '🧭', title: 'Career path', text: 'A north star, a ladder of stages, and month, year, and 5-year goals.' },
  { icon: '💚', title: 'Perfect Matches', text: 'Businesses that opted in, ranked on skills and culture. Every application gets a reply.' },
  { icon: '📱', title: 'Doomscroll', text: 'Reels for jobs. The whole market, with a fit score on every post.' },
];

export default function Welcome() {
  const { startSeeker, startBusiness, seeker, myBiz } = useStore();
  const { isDesktop } = useLayout();
  const [step, setStep] = useState<'pick' | 'seeker' | 'business'>('pick');
  const [name, setName] = useState(seeker?.name ?? '');
  const [field, setField] = useState<FieldId>(seeker?.field ?? 'tech');
  const [bName, setBName] = useState(myBiz?.name ?? '');
  const [bLoc, setBLoc] = useState(myBiz?.location ?? '');
  const [bAbout, setBAbout] = useState(myBiz?.about ?? '');
  const [bLogo, setBLogo] = useState(myBiz?.logo ?? LOGOS[0]);
  const [bField, setBField] = useState<FieldId>(myBiz?.field ?? 'business');

  const fieldChips = (value: FieldId, set: (f: FieldId) => void) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
      {FIELDS.map((f) => (
        <Chip key={f.id} label={`${f.emoji} ${f.name}`} active={value === f.id} onPress={() => set(f.id)} />
      ))}
    </View>
  );

  const hero = (
    <View style={{ flex: isDesktop ? 1.15 : undefined, paddingRight: isDesktop ? 48 : 0 }}>
      <Logo size={isDesktop ? 30 : 34} />
      <Text style={{ color: C.text, fontSize: isDesktop ? 60 : 38, fontWeight: '900', lineHeight: isDesktop ? 64 : 42, letterSpacing: -1.5, marginTop: isDesktop ? 40 : 20 }}>
        Stop applying.{'\n'}
        <Text style={[{ color: C.lime }, textGlow(C.lime, 30)]}>Start matching.</Text>
      </Text>
      <Text style={[s.text, { fontSize: isDesktop ? 19 : 16, lineHeight: isDesktop ? 28 : 23, color: C.dim, marginTop: 16, maxWidth: 560 }]}>
        LinkedIn turned into a feed. LockedIn is its afterlife: grow your career a few minutes a day, and get matched with businesses that actually want your skills and the way you work.
      </Text>
      {isDesktop && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 36, marginHorizontal: -8 }}>
          {FEATURES.map((f) => (
            <View key={f.title} style={{ width: '50%', padding: 8 }}>
              <View style={[s.card, { marginTop: 0, height: '100%' }]}>
                <Text style={{ fontSize: 26 }}>{f.icon}</Text>
                <Text style={s.h2}>{f.title}</Text>
                <Text style={[s.dim, { marginTop: 4 }]}>{f.text}</Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );

  const panel = (
    <View style={{ flex: isDesktop ? 0.85 : undefined, marginTop: isDesktop ? 96 : 24 }}>
      {step === 'pick' && (
        <View>
          <Text style={[s.section, { marginTop: 0 }]}>Get started</Text>
          <Press style={[s.card, { borderColor: 'rgba(198,255,61,0.5)' }, glow(C.lime, 30, '33')]} onPress={() => setStep('seeker')}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Text style={{ fontSize: 34 }}>🙋</Text>
              <View style={{ flex: 1 }}>
                <Text style={[s.h2, { marginTop: 0 }]}>I'm looking for work</Text>
                <Text style={s.dim}>Daily grind, streaks, and matches with businesses that want you.</Text>
              </View>
              <Text style={{ color: C.lime, fontSize: 22 }}>→</Text>
            </View>
          </Press>
          <Press style={s.card} onPress={() => setStep('business')}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Text style={{ fontSize: 34 }}>🏢</Text>
              <View style={{ flex: 1 }}>
                <Text style={[s.h2, { marginTop: 0 }]}>I'm hiring</Text>
                <Text style={s.dim}>Post roles, describe your culture, see candidates ranked by real fit.</Text>
              </View>
              <Text style={{ color: C.dim, fontSize: 22 }}>→</Text>
            </View>
          </Press>
          {seeker && <Btn label={`Continue as ${seeker.name}`} kind="ghost" onPress={() => startSeeker(seeker.name, seeker.field)} />}
          <Text style={[s.dim, { marginTop: 18, fontSize: 12 }]}>Built for every career: tech, healthcare, business, creative, and trades.</Text>
        </View>
      )}

      {step === 'seeker' && (
        <View style={s.card}>
          <Text style={[s.h2, { marginTop: 0 }]}>What should we call you?</Text>
          <TextInput style={s.input} value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={C.dim} />
          <Text style={[s.h2, { marginTop: 20 }]}>Your field</Text>
          <Text style={s.dim}>Sets your daily tasks and job feed.</Text>
          {fieldChips(field, setField)}
          <Btn label="Start grinding →" disabled={!name.trim()} onPress={() => startSeeker(name.trim(), field)} />
          <Btn label="Back" kind="ghost" onPress={() => setStep('pick')} />
        </View>
      )}

      {step === 'business' && (
        <View style={s.card}>
          <Text style={[s.h2, { marginTop: 0 }]}>Your business</Text>
          <TextInput style={s.input} value={bName} onChangeText={setBName} placeholder="Business name" placeholderTextColor={C.dim} />
          <TextInput style={s.input} value={bLoc} onChangeText={setBLoc} placeholder="Location (e.g. Vancouver · Hybrid)" placeholderTextColor={C.dim} />
          <TextInput
            style={[s.input, { minHeight: 70 }]}
            value={bAbout}
            onChangeText={setBAbout}
            placeholder="What does your team do and what is it like to work there?"
            placeholderTextColor={C.dim}
            multiline
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {LOGOS.map((l) => (
              <Press key={l} onPress={() => setBLogo(l)} style={[s.dot, { width: 46 }, bLogo === l && { borderColor: C.lime, backgroundColor: C.limeDark }]}>
                <Text style={{ fontSize: 22 }}>{l}</Text>
              </Press>
            ))}
          </View>
          <Text style={[s.h2, { marginTop: 18 }]}>Industry</Text>
          {fieldChips(bField, setBField)}
          <Btn
            label="Create business profile →"
            disabled={!bName.trim()}
            onPress={() =>
              startBusiness({
                name: bName.trim(),
                logo: bLogo,
                location: bLoc.trim() || 'Location not set',
                about: bAbout.trim() || 'No description yet.',
                field: bField,
                traits: myBiz?.traits ?? DEFAULT_TRAITS,
                perk: 'Replies to every candidate',
              })
            }
          />
          <Btn label="Back" kind="ghost" onPress={() => setStep('pick')} />
        </View>
      )}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: isDesktop ? 56 : 20, paddingTop: isDesktop ? 48 : 40, paddingBottom: 64 }}>
      <View style={{ width: '100%', maxWidth: 1200, alignSelf: 'center', flexDirection: isDesktop ? 'row' : 'column' }}>
        {hero}
        {panel}
      </View>
    </ScrollView>
  );
}
