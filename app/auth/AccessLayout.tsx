import Link from 'next/link'
import Image from 'next/image'
import s from './access.module.css'

export default function AccessLayout({children,wide=false}:{children:React.ReactNode;wide?:boolean}) {
  return <div className={s.page}>
    <section className={s.box} style={wide ? {width:'min(100%,768px)'} : undefined}>
      <Link className={s.brand} href="/"><Image src="/logo.png" alt="" width={38} height={38}/>Markeetee</Link>
      {children}
    </section>
  </div>
}
