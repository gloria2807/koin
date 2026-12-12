import './globals.css';import type {Metadata} from 'next';
export const metadata:Metadata={title:'Koin | Sales Command Center',description:'Voice-powered sales operations for modern dealerships'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
