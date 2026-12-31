import { useState, type ReactNode } from 'react'
import { Image, Pressable, StyleSheet, Text, TextInput, View, type ImageSourcePropType, type TextInputInstance, type TextInputProps } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { categoryLabel, cityLabel, milesFrom, openingStatus, type Business, type Point } from './catalog'

export const theme = {
  brand: '#085041', mint: '#9FE1CB', accent: '#099F79', cream: '#F3F7F5', ink: '#172B24',
  muted: '#50645A', line: '#DEE6DE', white: '#FFFFFF', wash: '#EAF4EC', gold: '#98601A', danger: '#963424',
}
export type IconName = keyof typeof Feather.glyphMap

export function Icon({ name, color = theme.brand, size = 20 }: { name: IconName; color?: string; size?: number }) {
  return <Feather name={name} color={color} size={size} />
}

export function Button({ label, onPress, icon, secondary, disabled }: {
  label: string; onPress: () => void; icon?: IconName; secondary?: boolean; disabled?: boolean
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
    style={({ pressed }) => [s.button, secondary && s.secondary, (pressed || disabled) && s.pressed]}>
    {icon && <Icon name={icon} color={secondary ? theme.brand : theme.white} size={18} />}
    <Text style={[s.buttonText, secondary && s.secondaryText]}>{label}</Text>
  </Pressable>
}

export function IconButton({ icon, label, onPress, light }: { icon: IconName; label: string; onPress: () => void; light?: boolean }) {
  return <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={[s.iconButton, light && s.iconLight]}>
    <Icon name={icon} />
  </Pressable>
}

export function SearchField({ value, onChangeText, placeholder, onSubmitEditing, onClear, inputRef }: TextInputProps & {
  value: string; onClear?: () => void; inputRef?: React.Ref<TextInputInstance>
}) {
  return <View style={s.searchField}>

    <TextInput ref={inputRef} value={value} onChangeText={onChangeText} placeholder={placeholder}
      accessibilityLabel={placeholder} placeholderTextColor={theme.muted} returnKeyType="search"
      onSubmitEditing={onSubmitEditing} style={s.searchInput} />
    {!!value && onClear && <IconButton icon="x" label="Clear search" onPress={onClear} />}
  </View>
}

export function Chip({ label, selected, onPress, icon, disabled }: {
  label: string; selected?: boolean; onPress: () => void; icon?: IconName; disabled?: boolean
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled}
    onPress={onPress} style={[s.chip, selected && s.chipActive, disabled && s.pressed]}>
    {icon && <Icon name={icon} color={selected ? theme.white : theme.brand} size={15} />}
    <Text style={[s.chipText, selected && { color: theme.white }]}>{label}</Text>
  </Pressable>
}

export function Photo({ uri, source, style, mode = 'cover' }: {
  uri?: string | null; source?: ImageSourcePropType; style?: React.ComponentProps<typeof View>['style']; mode?: 'cover' | 'contain'
}) {
  const [failed, setFailed] = useState<string | undefined>()
  const image = uri && uri !== failed ? { uri } : source
  return <View style={[s.imageFrame, style]}>
    {image ? <Image accessible={false} source={image} style={s.image} resizeMode={mode}
      onError={() => { if (uri) setFailed(uri) }} />
      : <Icon name="shopping-bag" size={32} />}
  </View>
}

export function SaveButton({ saved, onPress, disabled }: { saved: boolean; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={saved ? 'Remove from saved' : 'Save business'}
    accessibilityState={{ selected: saved, disabled }} disabled={disabled} onPress={onPress} style={[s.heart, disabled && s.pressed]}>
    <MaterialIcons name={saved ? 'favorite' : 'favorite-border'} color={theme.brand} size={23} />
  </Pressable>
}

export function Rating({ business }: { business: Business }) {
  return business.review_count && business.rating != null
    ? <Text style={s.ratingValue}>{Number(business.rating).toFixed(1)} · {business.review_count} {business.review_count === 1 ? 'review' : 'reviews'}</Text>
    : <Text style={s.small}>No reviews yet</Text>
}

export function Hours({ business }: { business: Business }) {
  const status = openingStatus(business)
  return <Text style={[s.badge, status === 'Open now' && s.activeBadge]}>{status}</Text>
}

export function BusinessCard({ business, point, saved, onOpen, onSave, compact, showHours, saving }: {
  business: Business; point?: Point; saved: boolean; onOpen: () => void; onSave: () => void;
  compact?: boolean | 'map'; showHours?: boolean; saving?: boolean
}) {
  const miles = milesFrom(point, business)
  const locality = [cityLabel(business), miles == null ? '' : `${miles < 0.1 ? '<0.1' : miles.toFixed(miles < 10 ? 1 : 0)} mi`].filter(Boolean).join(' · ')
  return <View style={[s.card, compact === true && s.compactCard]}>
    <Pressable accessibilityRole="button" accessibilityLabel={`View ${business.name}`} onPress={onOpen} style={compact !== true && s.mapCardContent}>
      <Photo uri={business.cover_image} style={compact === 'map' ? s.mapCardPhoto : compact ? s.cardPhoto : s.listPhoto} />
      <View style={[s.cardCopy, !compact && { flex: 1 }, compact === 'map' && s.mapCardCopy]}>
        <Text style={s.cardName} numberOfLines={2}>{business.name}</Text>
        <Text style={s.small}>{categoryLabel(business.category)}{locality ? ` · ${locality}` : ''}</Text>
        <View style={s.cardBottom}><Rating business={business} />{showHours && <Hours business={business} />}</View>
      </View>
    </Pressable>
    {compact === 'map' && <View style={s.cardHeart}><SaveButton saved={saved} onPress={onSave} disabled={saving} /></View>}
  </View>
}

export function Feedback({ title, body, icon = 'search', children }: { title: string; body?: string; icon?: IconName; children?: ReactNode }) {
  return <View style={s.feedback}>
    <View style={s.feedbackIcon}><Icon name={icon} size={24} /></View>
    <Text style={s.heading}>{title}</Text>
    {body && <Text style={s.feedbackBody}>{body}</Text>}
    {children}
  </View>
}

export function Skeletons() {
  return <View accessibilityLabel="Loading" accessibilityRole="progressbar" style={s.skeletons}>
    {[1, 2].map(item => <View key={item} style={s.skeleton}><View style={s.skeletonPhoto} /><View style={s.skeletonLine} /></View>)}
  </View>
}

export function MenuRow({ title, icon, onPress, value }: { title: string; icon: IconName; onPress: () => void; value?: string }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={s.menuRow}>
    <Icon name={icon} size={19} /><Text style={s.menuTitle}>{title}</Text>
    {value && <Text style={s.small}>{value}</Text>}<Icon name="chevron-right" size={17} />
  </Pressable>
}

export const s = StyleSheet.create({
  heading: { color: theme.ink, fontSize: 21, fontWeight: '800', letterSpacing: -0.5 },
  title: { color: theme.ink, fontSize: 35, fontWeight: '900', letterSpacing: -1.3 },
  body: { color: theme.ink, fontSize: 16, lineHeight: 24 },
  small: { color: theme.muted, fontSize: 13, lineHeight: 19 },
  link: { color: theme.brand, fontWeight: '800', fontSize: 14, paddingVertical: 10 },
  error: { color: theme.danger, fontSize: 14, lineHeight: 20 },
  field: { borderWidth: 1, borderColor: theme.line, padding: 13, minHeight: 48, borderRadius: 12, backgroundColor: theme.white, color: theme.ink, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, flexWrap: 'wrap' },
  spread: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  stack: { gap: 12 },
  button: { backgroundColor: theme.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 26, paddingHorizontal: 16, minHeight: 46 },
  secondary: { backgroundColor: theme.white, borderWidth: 1, borderColor: theme.line },
  buttonText: { color: theme.white, fontWeight: '800', fontSize: 14 },
  secondaryText: { color: theme.brand },
  pressed: { opacity: 0.55 },
  iconButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 23 },
  iconLight: { backgroundColor: theme.white },
  searchField: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 55, borderRadius: 30, paddingLeft: 23, paddingRight: 5, borderWidth: 0, borderColor: theme.line, backgroundColor: theme.white },
  searchInput: { flex: 1, alignSelf: 'stretch', minHeight: 50, color: theme.ink, fontSize: 16 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 17, minHeight: 38, borderRadius: 23, borderWidth: 0, borderColor: theme.line, backgroundColor: theme.white },
  chipActive: { backgroundColor: theme.accent },
  chipText: { color: theme.brand, fontWeight: '700', fontSize: 13 },
  imageFrame: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#DBE9DE' },
  image: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  heart: { backgroundColor: theme.white, borderRadius: 24, width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.line },
  card: { backgroundColor: theme.white, overflow: 'hidden' },
  compactCard: { width: 280 },
  mapCardContent: { flexDirection: 'row', alignItems: 'stretch' },
  mapCardPhoto: { width: 72, minHeight: 84 },
  mapCardCopy: { flex: 1, paddingRight: 60 },
  cardPhoto: { width: '100%', height: 150 },
  listPhoto: { width: '34%', minHeight: 118 },
  cardCopy: { justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 4 },
  cardName: { color: theme.ink, fontSize: 17, fontWeight: '800' },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardHeart: { position: 'absolute', right: 10, top: 10 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ratingValue: { color: theme.ink, fontWeight: '800', fontSize: 13 },
  badge: { fontSize: 13, color: theme.muted, fontWeight: '600' },
  activeBadge: { color: '#007357' },
  feedback: { gap: 9, alignItems: 'center', padding: 22, backgroundColor: theme.white, borderWidth: 1, borderColor: theme.line, borderRadius: 18 },
  feedbackIcon: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 26, backgroundColor: theme.wash },
  feedbackBody: { color: theme.muted, textAlign: 'center', fontSize: 14, lineHeight: 21 },
  skeletons: { gap: 12 },
  skeleton: { overflow: 'hidden', borderRadius: 16, backgroundColor: theme.white },
  skeletonPhoto: { height: 108, backgroundColor: '#E0E9E1' },
  skeletonLine: { height: 12, width: '44%', margin: 14, backgroundColor: '#E0E9E1', borderRadius: 4 },
  menuRow: { minHeight: 51, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 11, borderBottomWidth: 1, borderColor: theme.line },
  menuTitle: { flex: 1, color: theme.ink, fontSize: 15, fontWeight: '600' },
})
