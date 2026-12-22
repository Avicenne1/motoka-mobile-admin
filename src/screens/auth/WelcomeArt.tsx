import React from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, Text as Label } from 'react-native-svg';

const ink = '#112D56';
const snow = '#F4FBFF';

function Bus() {
  return <G>
    <Ellipse cx="174" cy="236" rx="124" ry="13" fill="#091D41" opacity={0.33}/>
    <Path d="M0 252Q128 265 340 222V286H0Z" fill="#627EA2"/>
    <Path d="M0 270L79 264M107 262L196 252M226 248L325 233" stroke={snow} strokeWidth="4"/>
    {[84,199,263].map(x => <G key={x}>
      <Ellipse cx={x} cy={x === 84 ? 212 : 227} rx="15" ry="20" fill="#081B3A"/>
      <Ellipse cx={x-4} cy={x === 84 ? 212 : 227} rx="12" ry="19" fill={ink}/>
      <Ellipse cx={x-4} cy={x === 84 ? 212 : 227} rx="7" ry="12" fill="#A9C3E0"/>
      <Ellipse cx={x-4} cy={x === 84 ? 212 : 227} rx="4" ry="7" fill="#47668C"/>
    </G>)}
    <Path d="M48 200V116Q48 105 61 103L197 71Q208 68 228 70L264 73Q282 75 286 96L297 165V214Q295 225 278 227L221 232L211 230Q210 200 194 201Q179 200 178 224L96 212Q94 188 80 189Q66 189 65 208L54 206Q48 205 48 200" fill="url(#coach)"/>
    <Path d="M49 116Q52 107 63 105L211 75L274 80L259 74L211 69L61 102Q48 104 49 116" fill={snow}/>
    <Path d="M49 123L207 91L209 162L49 169Z" fill={ink}/>
    {[53,74,99,129,166].map((x,i) => {
      const w = [17,21,26,33,37][i];
      return <Path key={x} d={`M${x} ${135-x*.19}l${w} ${-w*.19}V${164-(x+w)*.04}l${-w} ${w*.04}Z`} fill="url(#glass)"/>;
    })}
    <Path d="M48 175L211 173V202Q173 172 124 184L49 183Z" fill="#F6FAFF"/>
    <Path d="M99 192Q155 186 177 195L130 195Z" fill="#FFBE48"/>
    <Path d="M210 82Q220 72 266 79Q282 80 285 100L297 167V213Q297 223 279 225L220 231Q213 229 213 219Z" fill="url(#nose)"/>
    <Path d="M218 98Q218 88 227 88H269Q278 88 280 101L289 157Q290 165 281 166L226 168Q218 168 218 159Z" fill={ink}/>
    <Path d="M222 107H277L285 160L222 163Z" fill="url(#glass)"/>
    <Path d="M231 107L261 107L224 157H222V120Z" fill={snow} opacity={0.16}/>
    <Path d="M212 121L197 117V128M281 116L300 113V126" stroke={ink} strokeWidth="4" fill="none"/>
    <Rect x="191" y="122" width="10" height="22" rx="4" fill={ink}/>
    <Rect x="296" y="120" width="10" height="22" rx="4" fill={ink}/>
    <Path d="M215 179Q252 196 297 177V208L215 213Z" fill="#1257DB"/>
    <Path d="M219 189L236 193L239 200L219 197ZM292 186L278 191L275 198L293 195Z" fill="#FFE194"/>
    <Rect x="245" y="204" width="23" height="8" rx="2" fill="#FFB934"/>
    <Path d="M224 218L287 214" stroke={ink} strokeWidth="5" strokeLinecap="round"/>
    <Label x="254" y="101" fontSize="9" fontWeight="bold" textAnchor="middle" fill="white">MOTOKA</Label>
  </G>;
}

function MapArt() {
  return <G>
    <Path d="M20 236L54 79L140 55L220 78L284 47L319 222L222 263L127 240Z" fill={ink} opacity={0.32}/>
    <Path d="M20 225L54 68L140 44L220 67L284 36L319 211L222 252L127 229Z" fill="#D5F4D7" stroke={snow} strokeWidth="6" strokeLinejoin="round"/>
    <Path d="M140 44L220 67L222 252L127 229Z" fill="#ACDDCE"/>
    <Path d="M32 173Q60 153 96 185T162 212L174 240L125 229L21 225Z" fill="#60BAF6"/>
    <Path d="M73 68L93 125L206 162L295 111M45 121L100 98L187 131L284 71M247 221L231 160L271 113" stroke="white" strokeWidth="4" opacity={0.75} fill="none"/>
    <Path d="M205 84C137 74 194 153 114 143S114 206 183 214" fill="none" stroke="white" strokeWidth="10"/>
    <Path d="M205 84C137 74 194 153 114 143S114 206 183 214" fill="none" stroke="#236BE9" strokeWidth="5" strokeDasharray="8 6" strokeLinecap="round"/>
    {[[205,84,'Beni'],[114,143,'Butembo'],[183,214,'Goma']].map(([x,y,name]) => <G key={name} transform={`translate(${x} ${y})`}>
      <Ellipse rx="14" ry="5" fill={ink} opacity={0.2}/>
      <Path d="M0 0Q-17 -18 -17 -29A17 17 0 1 1 17 -29Q17 -18 0 0" fill={name === 'Butembo' ? '#FF783F' : '#1959D4'}/>
      <Circle cy="-29" r="7" fill="white"/>
      <Rect x="13" y="-16" width={name === 'Butembo' ? 82 : 58} height="26" rx="10" fill={ink}/>
      <Label x="23" y="2" fill="white" fontSize="13" fontWeight="bold">{name}</Label>
    </G>)}
    <G transform="translate(249 144)">
      <Path d="M0 0L28 -12L56 0V32L28 46L0 32Z" fill="#FAAC43"/>
      <Path d="M0 0L28 13L56 0L28 -12Z" fill="#FFE098"/>
      <Path d="M28 13L56 0V32L28 46Z" fill="#EA7629"/>
      <Path d="M13 -6L41 7V19" fill="none" stroke="#FFF6CF" strokeWidth="7"/>
    </G>
  </G>;
}

function Office() {
  return <G>
    <Path d="M62 286L70 201Q75 161 122 152H182Q228 155 238 215L254 286" fill="url(#coach)"/>
    <Path d="M125 125L126 160L151 188L176 158V125Z" fill="#874534"/>
    <Path d="M109 78Q101 38 150 34Q204 32 194 87V110Q187 149 154 151Q117 144 111 113Z" fill="#AE6244"/>
    <Path d="M109 99Q84 42 116 38Q121 15 163 24Q202 23 202 60L194 100L184 89V69Q149 73 129 58L119 72V94Z" fill="#182640"/>
    <Circle cx="111" cy="102" r="10" fill="#AF6344"/><Circle cx="194" cy="102" r="10" fill="#AF6344"/>
    {[134,174].map(x => <G key={x}>
      <Rect x={x-16} y="84" width="33" height="24" rx="9" fill="#CD8261" stroke={ink} strokeWidth="4"/>
      <Circle cx={x+2} cy="96" r="3" fill={ink}/>
    </G>)}
    <Path d="M151 94H158" stroke={ink} strokeWidth="4"/>
    <Path d="M140 121Q154 137 170 121Z" fill="white"/>
    <Path d="M125 149L151 178L176 149L190 159L167 196L151 180L134 196L109 157Z" fill="white"/>
    <Rect x="176" y="117" width="130" height="108" rx="19" fill={ink} opacity={0.18}/>
    <Rect x="176" y="110" width="130" height="108" rx="19" fill={snow}/>
    {[17,29,24,51,65].map((h,i)=><Rect key={i} x={191+i*21} y={202-h} width="13" height={h} rx="5" fill={i===4?'#11B990':'#3E81F8'}/>)}
    <Path d="M195 155L217 141L237 148L268 124M256 124H268V136" stroke="#12A481" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    <Path d="M40 230Q41 221 51 221H180Q190 221 193 230L205 284H56Z" fill="#0F2343"/>
    <Path d="M35 230Q35 221 45 221H175Q185 221 188 230L199 286H51Z" fill="#405F90"/>
    <Label x="116" y="266" fontWeight="bold" fontSize="27" fill={snow} textAnchor="middle">M</Label>
  </G>;
}

export default function WelcomeArt({ index, dark }: { index: number; dark: boolean }) {
  const gradients = {
    sky: dark ? ['#112A55','#3978A2'] : ['#B5E2FF','#F2F9FE'],
    coach: ['#549EFF','#0F50D3'], glass: ['#579BC3','#11264B'], nose: ['#FFEFD8','#D4EDFF'],
  };
  return <Svg width="100%" height="100%" viewBox="0 0 340 286" preserveAspectRatio="xMidYMid slice">
    <Defs>{Object.entries(gradients).map(([id, colors]) => <LinearGradient key={id} id={id} x1="0" x2="0" y1="0" y2="1">
      <Stop offset="0" stopColor={colors[0]}/><Stop offset="1" stopColor={colors[1]}/>
    </LinearGradient>)}</Defs>
    <Rect width="340" height="286" fill="url(#sky)"/>
    <Circle cx={index===2?265:71} cy="60" r="38" fill={dark?'#FFF2CC':'#FFCE68'}/>
    <Path d="M0 115L97 48L130 49L211 116L288 80L340 109V286H0" fill={dark?'#335583':'#82B7D8'}/>
    <Path d="M0 103Q64 110 124 158L233 101L268 111L340 72V286H0" fill={dark?'#205378':'#4B94AA'}/>
    <Path d="M0 132Q53 156 111 157H340V286H0" fill={dark?'#31819B':'#6EC6DC'}/>
    <Path d="M0 178L340 156V286H0" fill={dark?'#144962':'#5EBA9C'}/>
    {index===0 && <Path d="M0 195L340 224V286H0" fill="#425D83"/>}
    {index===0 ? <Bus/> : index===1 ? <MapArt/> : <Office/>}
  </Svg>;
}
