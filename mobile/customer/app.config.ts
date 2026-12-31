import type { ConfigContext } from 'expo/config'

export default function configure({ config }: ConfigContext) {
  const androidGoogleMapsApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY
  const iosGoogleMapsApiKey = process.env.GOOGLE_MAPS_IOS_API_KEY
  if (!androidGoogleMapsApiKey && !iosGoogleMapsApiKey) return config
  return {
    ...config,
    extra: { ...config.extra, useGoogleMapsOnIOS: Boolean(iosGoogleMapsApiKey) },
    plugins: [...(config.plugins ?? []), ['react-native-maps', { androidGoogleMapsApiKey, iosGoogleMapsApiKey }]],
  }
}
