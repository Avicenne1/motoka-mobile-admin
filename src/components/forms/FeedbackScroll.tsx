import React, { createContext, useContext, useEffect, useRef } from 'react';
import { AccessibilityInfo, Keyboard, ScrollView, ScrollViewProps, Text, View } from 'react-native';
import { useThemeColors } from '../../stores/themeStore';

const Report = createContext<(errors:object)=>void>(()=>{});
export const useReportErrors = () => useContext(Report);

const Registry = createContext<Map<View,string> | null>(null);

export function FieldError({message}: {message:string}) {
  const registry = useContext(Registry);
  const theme = useThemeColors();
  const ref = useRef<View>(null);
  React.useLayoutEffect(() => {
    const node = ref.current;
    if (!node || !registry) return;
    registry.set(node,message);
    return () => { registry.delete(node); };
  },[message,registry]);
  return <View ref={ref} collapsable={false}>
    <Text accessibilityRole="alert" style={{color:theme.error,fontSize:14,marginTop:5,fontWeight:'500'}}>{message}</Text>
  </View>;
}

// Find the first visible validation error in layout order, including conditional fields.
export const FeedbackScroll = React.forwardRef<ScrollView, ScrollViewProps & {errors?:object}>(
  function FeedbackScroll({errors,...props}, forwarded) {
    const scroll = useRef<ScrollView>(null);
    const content = useRef<View>(null!);
    const [reported,report] = React.useState<object>({});
    const fields = useRef(new Map<View,string>()).current;
    React.useImperativeHandle(forwarded,()=>scroll.current!);
    useEffect(()=>{
      const messages = new Set(Object.values(errors ?? reported).filter(Boolean));
      if (!messages.size) return;
      Keyboard.dismiss();
      let current = true;
      const frame = requestAnimationFrame(()=>{
        const parent = content.current;
        if (!parent) return;
        const targets = Array.from(fields).filter(([,message])=>messages.has(message));
        const positions = targets.map(([node,message])=>new Promise<{y:number;message:string} | null>(resolve=>{
          node.measureLayout(parent,(_,y)=>resolve({y,message}),()=>resolve(null));
        }));
        void Promise.all(positions).then(rows=>{
          if (!current) return;
          const first = rows.filter(row=>row!==null).sort((a,b)=>a.y-b.y)[0];
          const offset = props.stickyHeaderIndices?.length ? 200 : 120;
          scroll.current?.scrollTo({y:Math.max(0,(first?.y ?? 0)-offset),animated:true});
          AccessibilityInfo.announceForAccessibility(first?.message ?? String([...messages][0]));
        });
      });
      return ()=>{ current = false; cancelAnimationFrame(frame); };
    },[errors,fields,reported]);
    return <Report.Provider value={report}><Registry.Provider value={fields}>
      <ScrollView keyboardShouldPersistTaps="handled" {...props} ref={scroll} innerViewRef={content}/>
    </Registry.Provider></Report.Provider>;
  }
);
