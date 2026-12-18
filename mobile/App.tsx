import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Linking, Platform, Pressable, SafeAreaView, StyleSheet, Text, View, useColorScheme} from 'react-native';
import {StatusBar} from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import WebView, { WebViewMessageEvent } from 'react-native-webview';

const site = (process.env.EXPO_PUBLIC_API_URL || 'https://namma-mane-karchu.vercel.app/api').replace(/\/api\/?$/, '');
const trusted = (url: string) => url === site + '/' || url.startsWith(site + '/?') || url.startsWith(site + '/#');
const projectId = Constants.easConfig?.projectId || Constants.expoConfig?.extra?.eas?.projectId || process.env.EXPO_PUBLIC_EAS_PROJECT_ID;

Notifications.setNotificationHandler({
  handleNotification: async () => ({shouldShowAlert:true, shouldPlaySound:true, shouldSetBadge:false})
});

async function deviceToken(enable: boolean) {
  if (!projectId) {
    if (enable) throw new Error('This build needs the existing Expo project ID to enable alerts.');
    return;
  }
  if (Platform.OS === 'android' && enable) {
    await Notifications.setNotificationChannelAsync('household',{name:'Household activity',importance:Notifications.AndroidImportance.HIGH});
  }
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && enable && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return;
  return (await Notifications.getExpoPushTokenAsync({projectId})).data;
}

// The household UI, sign-in and API stay on the existing origin. Only device
// registration and notification destinations cross the native boundary.
export default function App() {
  const view = useRef<WebView>(null);
  const [failed,setFailed] = useState(false);
  const [attempt,retry] = useState(0);
  const dark = useColorScheme() === 'dark';
  const loaded = useRef(false);
  const pending = useRef('');
  const lastId = useRef('');
  const backgroundColor = dark ? '#181715' : '#faf9f6';
  const color = dark ? '#fff' : '#322117';
  const flush = () => {
    if (!loaded.current || !pending.current) return;
    view.current?.injectJavaScript(`window.dispatchEvent(new MessageEvent('nmk-native-open',{data:{type:'OPEN',url:${JSON.stringify(pending.current)}}}));true;`);
    pending.current = '';
  };

  useEffect(() => {
    const open = (response:Notifications.NotificationResponse|null) => {
      const request = response?.notification.request;
      const url = request?.content.data?.url;
      if (!request || request.identifier === lastId.current || typeof url !== 'string' ||
          !/^\/\?tab=(ledger(&day=\d{4}-\d{2}-\d{2})?|analytics(&week=\d{4}-\d{2}-\d{2})?|pantry|settlements|profile)$/.test(url)) return;
      lastId.current = request.identifier;
      pending.current = url;
      flush();
    };
    const listener = Notifications.addNotificationResponseReceivedListener(open);
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    return () => listener.remove();
  },[]);

  const handleMessage = async ({nativeEvent}:WebViewMessageEvent) => {
    if (!trusted(nativeEvent.url)) return;
    let request;
    try { request = JSON.parse(nativeEvent.data); } catch { return; }
    if (request?.type !== 'DEVICE' || !/^[a-f0-9-]{36}$/i.test(request.id)) return;
    const result: {id:string;endpoint?:string;error?:string} = {id:request.id};
    try { result.endpoint = await deviceToken(request.enable === true); }
    catch (error) { result.error = projectId ? 'Unable to register for alerts. Check notification settings and try again.' : 'Expo project ID is missing from this build.'; }
    view.current?.injectJavaScript(`if (location.origin === ${JSON.stringify(site)}) window.dispatchEvent(new CustomEvent('nmk-device',{detail:${JSON.stringify(result)}}));true;`);
  };

  return <SafeAreaView style={{flex:1,backgroundColor}}>
    <StatusBar style={dark?'light':'dark'}/>
    {failed ? <View style={styles.center}>
      <Text style={[styles.name,{color}]}>Namma Mane Karchu</Text>
      <Text style={{color}}>Reconnect to load your household.</Text>
      <Pressable style={styles.button} onPress={() => {setFailed(false);retry(a => a+1)}}>
        <Text style={{color:'white',fontWeight:'700'}}>Try again</Text>
      </Pressable>
    </View> : <WebView ref={view} key={attempt} source={{uri:site+'/'}} style={{backgroundColor}}
      incognito cacheEnabled={false} pullToRefreshEnabled startInLoadingState
      onLoadStart={() => {loaded.current=false}}
      onLoad={() => {loaded.current=true;flush()}}
      onError={() => setFailed(true)}
      onHttpError={({nativeEvent}) => {if (trusted(nativeEvent.url)) setFailed(true)}}
      originWhitelist={['*']} onShouldStartLoadWithRequest={request => {
        if (trusted(request.url) || request.isTopFrame === false && /^https:\/\/(maps\.google\.com|www\.google\.com)\/maps[/?]/.test(request.url)) return true;
        if (/^(https?:|upi:|tel:|mailto:|whatsapp:|sms:)/i.test(request.url)) Linking.openURL(request.url).catch(() => {});
        return false;
      }}
      onMessage={handleMessage}
      renderLoading={() => <View style={[StyleSheet.absoluteFill,styles.center,{backgroundColor}]}>
        <ActivityIndicator size="large" color="#e94d13"/><Text style={[styles.name,{color}]}>Namma Mane Karchu</Text>
      </View>}/>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  center:{flex:1,alignItems:'center',justifyContent:'center',padding:24,gap:18},
  name:{fontSize:23,fontWeight:'800',letterSpacing:-0.8},
  button:{backgroundColor:'#c53b09',paddingHorizontal:24,paddingVertical:14,borderRadius:16}
});
