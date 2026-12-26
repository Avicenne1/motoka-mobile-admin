import {expiryDates} from '../../api/loyaltyAlerts';
import Constants from 'expo-constants';
import {Platform} from 'react-native';
import {reminders,type Notice} from '../../api/travelAlerts';

const native:typeof import('expo-notifications')|null=Platform.OS==='web'||Constants.executionEnvironment==='storeClient'
  ?null:require('expo-notifications');
export const supported=!!native;
const channel='voyageur';
let queue=Promise.resolve();
export function syncReminders(list:Notice[],enabled:boolean,prompt=false) {
  return sync('motoka-voyage-',()=>reminders(list,Date.now()),enabled,prompt);
}

export function syncExpiry(dates:string[],enabled:boolean,prompt=false) {
  return sync('motoka-fidelite-',()=>expiryDates(dates,Date.now()),enabled,prompt);
}

function sync(prefix:string,build:()=>{key:string;date:number;title:string}[],enabled:boolean,prompt:boolean) {
  queue=queue.catch(()=>{}).then(async()=>{
    if(!native) return;
    if(enabled && Platform.OS==='android') await native.setNotificationChannelAsync(channel,{
      name:'Voyages',importance:native.AndroidImportance.HIGH,
    });
    let allowed=enabled && (await native.getPermissionsAsync()).granted;
    if(prompt && !allowed) allowed=(await native.requestPermissionsAsync()).granted;
    const wanted=allowed?build():[];
    const existing=(await native.getAllScheduledNotificationsAsync()).filter(n=>n.identifier.startsWith(prefix));
    for(const n of existing) if(!wanted.some(r=>r.key===n.identifier))
      await native.cancelScheduledNotificationAsync(n.identifier);
    if(enabled && !allowed) throw new Error('Autorisez les notifications dans les réglages du téléphone.');
    for(const r of wanted) if(!existing.some(n=>n.identifier===r.key))
      await native.scheduleNotificationAsync({identifier:r.key,content:{
        title:r.title,body:'Ouvrez votre espace voyageur Motoka pour consulter les détails.',data:{traveller:true},
      },trigger:{type:native.SchedulableTriggerInputTypes.DATE,date:new Date(r.date),channelId:channel}});
  });
  return queue;
}
