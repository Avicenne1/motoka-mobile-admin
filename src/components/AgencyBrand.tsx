import React from 'react';
import {Image,Text,View} from 'react-native';
import {useQuery} from '@tanstack/react-query';
import {apiClient} from '../api/client';
import {useAuthStore} from '../stores/authStore';
import {BrandContext, type Identity,useBrand,useThemeColors} from '../stores/themeStore';

export const brandKey=(id:number)=>['agency-identity',id];
export function useIdentity(id:number) {
  return useQuery({
    queryKey:brandKey(id),enabled:!!id,staleTime:60000,refetchInterval:300000,retry:false,
    queryFn:async({signal})=>(await apiClient.get<{data:Identity}>('/agences/'+id+'/identite',{signal})).data.data,
  });
}

export function AgencyProvider({children}:{children:React.ReactNode}) {
  const {role,user,isAuthenticated}=useAuthStore();
  const id=isAuthenticated && role!=='superAdmin'?Number(user?.Idagence)||0:0;
  const {data}=useIdentity(id);
  return <BrandContext.Provider value={id && data?.Idagence===id?data:undefined}>{children}</BrandContext.Provider>;
}

export function Mark({name,uri,color,size=44}:{name:string;uri?:string|null;color:string;size?:number}) {
  return <View style={{width:size,height:size,borderRadius:12,justifyContent:'center',alignItems:'center',
    backgroundColor:uri?'#FFFFFF':color,overflow:'hidden'}}>
    {uri?<Image accessible accessibilityLabel={'Logo de '+name} source={{uri}} resizeMode="contain"
      style={{width:size-4,height:size-4}}/>:
      <Text style={{color:'#fff',fontSize:size*0.46,fontWeight:'800'}}>{name.trim().slice(0,1).toUpperCase()}</Text>}
  </View>;
}

export function AgencyBadge() {
  const brand=useBrand();
  const theme=useThemeColors();
  if(!brand) return null;
  return <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
    <Mark name={brand.nom} uri={brand.logo} color={theme.primary}/>
    <Text style={{color:theme.text,fontSize:17,fontWeight:'700',flexShrink:1}}>{brand.nom}</Text>
  </View>;
}
