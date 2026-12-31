import { FieldError } from './FeedbackScroll';
import React, { useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColors } from '../../stores/themeStore';
import { grid, iso, months, pad, pretty } from './calendar';

type Mode = 'date' | 'datetime' | 'month' | 'year';
type Page = 'day' | 'month' | 'year' | 'hour' | 'minute';
type Props = {
  value: string; label: string; onSelect: (s: string) => void;
  icon?: React.ComponentProps<typeof Icon>['name']; mode?: Mode;
  min?: string; max?: string; required?: boolean; error?: string; placeholder?: string;
  initial?: string; today?: string;
};

function Picker({ label, mode = 'date', value, onSelect, close, min, max, initial, today }: Props & { close: () => void }) {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const now = new Date();
  const current = today || iso(now.getFullYear(), now.getMonth(), now.getDate());
  const seed = value || initial || current;
  const [y, m = 1, d = 1] = seed.slice(0,10).split('-').map(Number);
  const [year, setYear] = useState(y);
  const [month, setMonth] = useState(m-1);
  const [day, setDay] = useState(d);
  const [hour, setHour] = useState(Number(seed.slice(11,13) || now.getHours()));
  const [minute, setMinute] = useState(Number(seed.slice(14,16) || 0));
  const [page, setPage] = useState<Page>(mode === 'year' || mode === 'month' ? mode : 'day');
  const [block, setBlock] = useState(Math.floor(y/12)*12);
  const clock = pad(hour) + ':' + pad(minute);
  const date = iso(year,month,day);
  const result = mode === 'year' ? String(year) : mode === 'month' ? date.slice(0,7) :
    mode === 'datetime' ? date + ' ' + clock : date;
  const outside = (s: string) => !!((min && s < min.slice(0,s.length)) || (max && s > max.slice(0,s.length)));
  const calendar = page !== 'hour' && page !== 'minute';
  const ink = { color: theme.text };
  const accent = { color: theme.primary, fontWeight: '700' as const };
  function change(n: number) {
    if (page === 'year') return setBlock(block+n*12);
    if (page === 'month') return setYear(year+n);
    const next = new Date(year, month+n, 1, 12);
    setMonth(next.getMonth()); setYear(next.getFullYear());
  }
  function jump(offset: number) {
    const next = new Date(current + 'T12:00:00');
    next.setDate(next.getDate()+offset);
    setYear(next.getFullYear()); setMonth(next.getMonth()); setDay(next.getDate());
    setBlock(Math.floor(next.getFullYear()/12)*12);
    setPage(mode === 'year' || mode === 'month' ? mode : 'day');
  }
  function arrow(n: number) {
    const disabled = page === 'year' ? (n < 0 ? block <= 1900 : block + 12 > 9999)
      : (n < 0 ? year === 1900 && (page === 'month' || month === 0) : year === 9999 && (page === 'month' || month === 11));
    return <Pressable accessibilityRole="button" accessibilityLabel={n < 0 ? 'Précédent' : 'Suivant'} disabled={disabled}
      onPress={() => change(n)} style={[s.arrow,{ backgroundColor: theme.surfaceVariant, opacity: disabled ? .3 : 1 }]}>
      <Icon name={n < 0 ? 'chevron-left' : 'chevron-right'} color={theme.text} size={24} />
    </Pressable>;
  }
  function cell(key: number, title: string, cols: number, active: boolean, disabled: boolean,
      press: () => void, highlight = false, accessibilityLabel = title) {
    return <Pressable key={key} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: active }} disabled={disabled} onPress={press}
      style={{ width: (100/cols + '%') as `${number}%`, padding: 2, minHeight: 44 }}>
      <View style={[s.cell,{ flex: 1, backgroundColor: active ? theme.primaryDark : cols === 7 ? 'transparent' : theme.surfaceVariant,
        borderColor: highlight ? theme.primary : 'transparent', opacity: disabled ? .32 : 1 }]}>
        <Text style={{ fontSize: 15, fontWeight: active || highlight ? '800' : '500',
          color: active ? 'white' : highlight ? theme.primary : theme.text }}>{title}</Text>
      </View>
    </Pressable>;
  }
  return <Modal transparent animationType="slide" visible onRequestClose={close}>
    <View style={[s.overlay,{ backgroundColor: theme.overlay, paddingTop: insets.top + 8 }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Annuler" />
      <View accessibilityViewIsModal style={[s.sheet,{ backgroundColor: theme.surface, paddingBottom: Math.max(16,insets.bottom) }]}>
        <View style={[s.handle,{backgroundColor:theme.border}]} />
        <View style={s.row}>
          <Text style={[ink,{ fontSize:18,fontWeight:'800',flex:1 }]}>{label}</Text>
          <Pressable style={s.arrow} accessibilityLabel="Fermer" onPress={close}><Icon name="close" size={23} color={theme.textSecondary} /></Pressable>
        </View>
        <ScrollView key={page} style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:10}}>
          <View style={[s.row,{ marginBottom: 10 }]}>
            <Pressable style={[s.tag,{flex:1,backgroundColor:theme.primary+'18'}]} onPress={() => setPage(mode === 'month' || mode === 'year' ? mode : 'day')}>
              <Icon name="calendar-month-outline" size={20} color={theme.primary} />
              <Text style={[accent,{flexShrink:1}]}>{pretty(result.split(' ')[0])}</Text>
            </Pressable>
            {mode === 'datetime' && <Pressable onPress={() => setPage('hour')} style={[s.tag,{backgroundColor:theme.primary+'18'}]}>
              <Icon name="clock-outline" size={20} color={theme.primary} /><Text style={accent}>{clock}</Text>
            </Pressable>}
          </View>
          {calendar ? <View style={s.row}>
            {arrow(-1)}
            <View style={[s.row,{flex:1,justifyContent:'center',flexWrap:'wrap'}]}>
              {page === 'day' && <Pressable style={s.title} onPress={() => setPage('month')}>
                <Text style={[ink,s.bold]}>{months[month]}</Text><Icon name="chevron-down" size={16} color={theme.text} />
              </Pressable>}
              {page === 'year' ? <Text style={[ink,s.bold]}>{block} – {block+11}</Text> :
                <Pressable style={s.title} onPress={() => { setBlock(Math.floor(year/12)*12); setPage('year'); }}>
                  <Text style={[ink,s.bold]}>{year}</Text><Icon name="chevron-down" size={16} color={theme.text} />
                </Pressable>}
            </View>
            {arrow(1)}
          </View> : <View style={s.row}>
            {(['hour','minute'] as const).map(p => <Pressable key={p} onPress={() => setPage(p)}
              style={[s.tag,{ flex:1,borderBottomWidth:2,borderColor:p === page ? theme.primary : theme.border }]}>
              <Text style={p === page ? accent : ink}>{p === 'hour' ? 'Heure · '+pad(hour) : 'Minutes · '+pad(minute)}</Text>
            </Pressable>)}
          </View>}
          {page === 'day' && <View style={s.grid}>
            {['Lu','Ma','Me','Je','Ve','Sa','Di'].map(name => <Text key={name}
              style={{width:'14.2857%',textAlign:'center',paddingVertical:10,color:theme.textSecondary,fontWeight:'600'}}>{name}</Text>)}
            {grid(year,month).map((n,i) => {
              if (!n) return <View key={i} style={{width:'14.2857%'}} />;
              const key = iso(year,month,n);
              return cell(i,String(n),7,key === date,outside(key),() => setDay(n),key === current,pretty(key));
            })}
          </View>}
          {page === 'month' && <View style={s.grid}>{months.map((name,i) =>
            cell(i,name,3,i===month,outside(iso(year,i,1).slice(0,7)),() => {
              setMonth(i); if (mode !== 'month') setPage('day');
            }))}</View>}
          {page === 'year' && <View style={s.grid}>{Array.from({length:12},(_,i) => block+i).map(n =>
            cell(n,String(n),3,n===year,n<1900 || n>9999 || outside(String(n)),() => {
              setYear(n); if (mode !== 'year') setPage('month');
            }))}</View>}
          {!calendar && <View style={s.grid}>{Array.from({length: page === 'hour' ? 24 : 60},(_,i) =>
            cell(i,pad(i),6,i===(page==='hour'?hour:minute),false,() => {
              if (page === 'hour') { setHour(i); setPage('minute'); } else setMinute(i);
            }))}</View>}
          {calendar && <View style={[s.row,{justifyContent:'center',flexWrap:'wrap'}]}>
            {([-1,0,1]).map(offset => {
              const dt = new Date(current+'T12:00:00'); dt.setDate(dt.getDate()+offset);
              if (offset && (mode==='month'||mode==='year'||outside(iso(dt.getFullYear(),dt.getMonth(),dt.getDate())))) return null;
              if (!offset && outside(current)) return null;
              return <Pressable style={s.title} key={offset} onPress={() => jump(offset)}>
                <Text style={accent}>{offset < 0 ? 'Hier' : offset ? 'Demain' : mode==='year' ? 'Cette année' : mode==='month' ? 'Ce mois' : 'Aujourd’hui'}</Text>
              </Pressable>;
            })}
          </View>}
        </ScrollView>
        <View style={[s.row,{borderTopWidth:1,borderColor:theme.border,paddingTop:12}]}>
          <Pressable onPress={close} style={s.tag}><Text style={ink}>Annuler</Text></Pressable>
          <Pressable disabled={outside(result)} onPress={() => {
            if (mode === 'datetime' && calendar) return setPage('hour');
            onSelect(result); close();
          }} style={[s.tag,{ flex:1, backgroundColor:theme.primaryDark,opacity:outside(result)?.45:1 }]}>
            <Text style={{color:'white',fontWeight:'700'}}>{mode === 'datetime' && calendar ? 'Choisir l’heure' : 'Valider'}</Text>
            <Icon name={mode==='datetime' && calendar ? 'arrow-right' : 'check'} color="white" size={19} />
          </Pressable>
        </View>
      </View>
    </View>
  </Modal>;
}

export default function DateField(props: Props) {
  const { label, value, required, error, onSelect, icon, mode, placeholder } = props;
  const theme = useThemeColors();
  const [visible, show] = useState(false);
  return <View style={{ marginBottom: 12, gap: 6 }}>
    <Text style={{ color: theme.textSecondary, fontWeight:'600' }}>{label}{required && <Text style={{color:theme.error}}> *</Text>}</Text>
    <View style={[s.row,{backgroundColor:theme.background,borderWidth:1,borderRadius:14,borderColor:error ? theme.error : theme.border}]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label + (value ? ', '+pretty(value) : '')}
        style={[s.tag,{flex:1,justifyContent:'flex-start'}]} onPress={() => { Keyboard.dismiss(); show(true); }}>
        <Icon name={icon ?? 'calendar-month-outline'} size={21} color={theme.primary} />
        <Text style={{flex:1,color:value ? theme.text : theme.textSecondary,fontSize:15}}>
          {value ? pretty(value) : placeholder || (mode==='datetime' ? 'Date et heure' : mode==='year' ? 'Choisir une année' : 'Choisir une date')}
        </Text>
        {(!value || required) && <Icon name="chevron-down" size={19} color={theme.textSecondary} />}
      </Pressable>
      {!!value && !required && <Pressable style={s.arrow} accessibilityLabel={'Effacer '+label} onPress={() => onSelect('')}>
        <Icon name="close-circle-outline" size={20} color={theme.textSecondary} />
      </Pressable>}
    </View>
    {!!error && <FieldError message={error} />}
    {visible && <Picker {...props} close={() => show(false)} />}
  </View>;
}

const s = StyleSheet.create({
  overlay:{flex:1, justifyContent:'flex-end',alignItems:'center'},
  sheet:{ width:'100%', maxWidth:520, maxHeight:'100%', borderTopLeftRadius:28,borderTopRightRadius:28,padding:16,paddingTop:9 },
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  title:{minHeight:44,paddingHorizontal:6,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:3},
  bold:{fontSize:16,fontWeight:'700'},
  arrow:{width:44,height:44,borderRadius:14,alignItems:'center',justifyContent:'center'},
  handle:{height:4,width:42,borderRadius:4,alignSelf:'center',marginBottom:6},
  grid:{flexDirection:'row',flexWrap:'wrap',marginTop:6},
  cell:{justifyContent:'center',alignItems:'center',borderRadius:13,borderWidth:1.5,paddingVertical:7},
  tag:{minHeight:48,padding:10,borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},
});
