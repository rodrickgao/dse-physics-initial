const brandImages = { chn: '/assets/brand/signature-chn.png', eng: '/assets/brand/signature-eng.png' };
export function BrandLogo({language='chn', math=false}) {
  if (math) return <img className="signature-logo math-signature" src={language==='eng'?'/math-en.svg':'/math-zh.svg'} alt={language==='eng'?'DDMath':'高多多数学'} width="540" height="164"/>;
  return <img className="signature-logo" src={brandImages[language==='eng'?'eng':'chn']} alt={language==='eng'?'DDPhysics':'高多多物理'} width="2172" height="724"/>;
}
