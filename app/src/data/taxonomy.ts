// Industries and roles the profile suggests while you type (Build 5). Each has keywords (abbreviations, other
// spellings, Spanish words) and similar items to propose next. Users can still add anything that isn't listed.
// The first names keep the original values (Fintech & Payments, Product Management…), used by News and the AI.

export interface TaxonomyItem {
  name: string;
  keywords: string[];
  similar: string[];
}

export const INDUSTRY_CATALOG: TaxonomyItem[] = [
  { name: 'Fintech & Payments', keywords: ['fintech', 'payments', 'pagos', 'cards', 'neobank', 'crypto', 'blockchain', 'banking technology'], similar: ['Banking & Financial Services', 'Technology & AI', 'Insurance', 'Software & SaaS'] },
  { name: 'Technology & AI', keywords: ['tech', 'technology', 'tecnologia', 'ai', 'artificial intelligence', 'machine learning', 'big tech'], similar: ['Software & SaaS', 'Fintech & Payments', 'Telecommunications', 'Gaming'] },
  { name: 'Media & Entertainment', keywords: ['media', 'entertainment', 'streaming', 'music', 'film', 'tv', 'publishing', 'entretenimiento'], similar: ['Gaming', 'Sports', 'Marketing & Advertising', 'Technology & AI'] },
  { name: 'Industrial Technology', keywords: ['industrial', 'manufacturing', 'automation', 'robotics', 'industry 4.0', 'manufactura'], similar: ['Energy & Climate', 'Automotive & Mobility', 'Logistics & Supply Chain', 'Technology & AI'] },
  { name: 'Consumer & Retail', keywords: ['consumer', 'retail', 'cpg', 'fmcg', 'consumo', 'consumer goods'], similar: ['E-commerce', 'Luxury & Fashion', 'Food & Beverage', 'Marketing & Advertising'] },
  { name: 'Healthcare', keywords: ['health', 'healthcare', 'hospital', 'medical', 'salud'], similar: ['Biotech & Pharma', 'Health Tech', 'Insurance', 'Consulting'] },
  { name: 'Consulting', keywords: ['consulting', 'consultancy', 'consultoria', 'management consulting', 'mbb', 'big 4'], similar: ['Banking & Financial Services', 'Private Equity & Venture Capital', 'Technology & AI', 'Government & Public Sector'] },
  { name: 'Banking & Financial Services', keywords: ['banking', 'bank', 'banca', 'finance', 'financial services', 'finanzas', 'investment banking', 'ib'], similar: ['Fintech & Payments', 'Asset & Wealth Management', 'Private Equity & Venture Capital', 'Insurance'] },
  { name: 'Private Equity & Venture Capital', keywords: ['private equity', 'pe', 'venture capital', 'vc', 'investing', 'inversion', 'buyout'], similar: ['Asset & Wealth Management', 'Banking & Financial Services', 'Consulting', 'Technology & AI'] },
  { name: 'Asset & Wealth Management', keywords: ['asset management', 'wealth management', 'investment management', 'hedge fund', 'am', 'wm'], similar: ['Banking & Financial Services', 'Private Equity & Venture Capital', 'Fintech & Payments', 'Insurance'] },
  { name: 'Insurance', keywords: ['insurance', 'insurtech', 'seguros', 'reinsurance'], similar: ['Banking & Financial Services', 'Fintech & Payments', 'Healthcare', 'Asset & Wealth Management'] },
  { name: 'Software & SaaS', keywords: ['software', 'saas', 'b2b software', 'enterprise software', 'cloud'], similar: ['Technology & AI', 'Fintech & Payments', 'Health Tech', 'Telecommunications'] },
  { name: 'E-commerce', keywords: ['ecommerce', 'e-commerce', 'online retail', 'marketplace', 'comercio electronico'], similar: ['Consumer & Retail', 'Technology & AI', 'Logistics & Supply Chain', 'Marketing & Advertising'] },
  { name: 'Luxury & Fashion', keywords: ['luxury', 'fashion', 'moda', 'lujo', 'apparel', 'beauty'], similar: ['Consumer & Retail', 'E-commerce', 'Marketing & Advertising', 'Hospitality & Travel'] },
  { name: 'Food & Beverage', keywords: ['food', 'beverage', 'f&b', 'restaurants', 'alimentos', 'bebidas', 'cpg'], similar: ['Consumer & Retail', 'Hospitality & Travel', 'Logistics & Supply Chain', 'E-commerce'] },
  { name: 'Biotech & Pharma', keywords: ['biotech', 'pharma', 'pharmaceutical', 'life sciences', 'farmaceutica'], similar: ['Healthcare', 'Health Tech', 'Consulting', 'Private Equity & Venture Capital'] },
  { name: 'Health Tech', keywords: ['health tech', 'healthtech', 'digital health', 'medtech'], similar: ['Healthcare', 'Biotech & Pharma', 'Software & SaaS', 'Technology & AI'] },
  { name: 'Energy & Climate', keywords: ['energy', 'climate', 'cleantech', 'renewables', 'oil and gas', 'sustainability', 'energia', 'esg'], similar: ['Industrial Technology', 'Automotive & Mobility', 'Government & Public Sector', 'Consulting'] },
  { name: 'Automotive & Mobility', keywords: ['automotive', 'mobility', 'cars', 'ev', 'electric vehicles', 'transportation', 'autos'], similar: ['Industrial Technology', 'Energy & Climate', 'Logistics & Supply Chain', 'Technology & AI'] },
  { name: 'Real Estate', keywords: ['real estate', 'property', 'proptech', 'inmobiliaria', 'reit'], similar: ['Private Equity & Venture Capital', 'Banking & Financial Services', 'Hospitality & Travel', 'Asset & Wealth Management'] },
  { name: 'Telecommunications', keywords: ['telecom', 'telecommunications', 'telco', 'wireless', '5g', 'telecomunicaciones'], similar: ['Technology & AI', 'Media & Entertainment', 'Software & SaaS', 'Industrial Technology'] },
  { name: 'Gaming', keywords: ['gaming', 'video games', 'esports', 'videojuegos'], similar: ['Media & Entertainment', 'Technology & AI', 'Sports', 'Software & SaaS'] },
  { name: 'Sports', keywords: ['sports', 'deportes', 'athletics', 'sports business'], similar: ['Media & Entertainment', 'Consumer & Retail', 'Gaming', 'Marketing & Advertising'] },
  { name: 'Education & EdTech', keywords: ['education', 'edtech', 'educacion', 'learning', 'university'], similar: ['Technology & AI', 'Nonprofit & Social Impact', 'Government & Public Sector', 'Software & SaaS'] },
  { name: 'Government & Public Sector', keywords: ['government', 'public sector', 'policy', 'gobierno', 'public policy'], similar: ['Nonprofit & Social Impact', 'Consulting', 'Energy & Climate', 'Education & EdTech'] },
  { name: 'Nonprofit & Social Impact', keywords: ['nonprofit', 'social impact', 'ngo', 'impact investing', 'ong'], similar: ['Government & Public Sector', 'Education & EdTech', 'Energy & Climate', 'Consulting'] },
  { name: 'Hospitality & Travel', keywords: ['hospitality', 'travel', 'hotels', 'airlines', 'tourism', 'turismo', 'hoteleria'], similar: ['Consumer & Retail', 'Food & Beverage', 'Real Estate', 'Luxury & Fashion'] },
  { name: 'Marketing & Advertising', keywords: ['marketing', 'advertising', 'adtech', 'agency', 'publicidad'], similar: ['Media & Entertainment', 'Consumer & Retail', 'Technology & AI', 'E-commerce'] },
  { name: 'Logistics & Supply Chain', keywords: ['logistics', 'supply chain', 'shipping', 'freight', 'logistica'], similar: ['Industrial Technology', 'E-commerce', 'Automotive & Mobility', 'Consumer & Retail'] },
];

export const ROLE_CATALOG: TaxonomyItem[] = [
  { name: 'Product Management', keywords: ['product manager', 'pm', 'apm', 'product owner', 'producto'], similar: ['Product Strategy', 'Product Marketing', 'Program Management', 'UX & Design'] },
  { name: 'Product Strategy', keywords: ['product strategy', 'product planning', 'estrategia de producto'], similar: ['Product Management', 'Corporate Strategy', 'Strategy & Operations', 'Innovation'] },
  { name: 'Innovation', keywords: ['innovation', 'new ventures', 'corporate venturing', 'innovacion'], similar: ['Product Strategy', 'Entrepreneurship', 'Corporate Strategy', 'Business Development'] },
  { name: 'Business Development', keywords: ['business development', 'bd', 'bizdev', 'desarrollo de negocios'], similar: ['Partnerships', 'Sales', 'Go-to-Market', 'Corporate Development'] },
  { name: 'Go-to-Market', keywords: ['go to market', 'gtm', 'launch', 'commercialization'], similar: ['Product Marketing', 'Sales', 'Business Development', 'Growth'] },
  { name: 'Strategy & Operations', keywords: ['strategy and operations', 'bizops', 's&o', 'business operations', 'operaciones'], similar: ['Corporate Strategy', 'Operations', 'Management Consulting', 'Product Strategy'] },
  { name: 'Marketing', keywords: ['marketing', 'mercadeo', 'digital marketing'], similar: ['Brand Management', 'Product Marketing', 'Growth', 'Go-to-Market'] },
  { name: 'Partnerships', keywords: ['partnerships', 'alliances', 'partner manager', 'alianzas'], similar: ['Business Development', 'Sales', 'Corporate Development', 'Go-to-Market'] },
  { name: 'Management Consulting', keywords: ['consultant', 'consulting', 'consultor', 'consultora', 'strategy consulting', 'mbb'], similar: ['Corporate Strategy', 'Strategy & Operations', 'Private Equity', 'General Management'] },
  { name: 'Investment Banking', keywords: ['investment banker', 'investment banking', 'ib', 'ibd', 'm&a', 'banquero de inversion'], similar: ['Private Equity', 'Corporate Development', 'Corporate Finance', 'Sales & Trading'] },
  { name: 'Private Equity', keywords: ['private equity', 'pe', 'buyout', 'growth equity'], similar: ['Venture Capital', 'Investment Banking', 'Corporate Development', 'Management Consulting'] },
  { name: 'Venture Capital', keywords: ['venture capital', 'vc', 'investor', 'startup investing', 'inversionista'], similar: ['Private Equity', 'Entrepreneurship', 'Corporate Development', 'Innovation'] },
  { name: 'Corporate Development', keywords: ['corporate development', 'corp dev', 'm&a', 'mergers and acquisitions'], similar: ['Investment Banking', 'Corporate Strategy', 'Private Equity', 'Business Development'] },
  { name: 'Corporate Strategy', keywords: ['corporate strategy', 'strategy', 'estrategia', 'strategic planning'], similar: ['Strategy & Operations', 'Management Consulting', 'Corporate Development', 'Product Strategy'] },
  { name: 'Corporate Finance', keywords: ['corporate finance', 'fp&a', 'finance', 'finanzas', 'treasury', 'cfo'], similar: ['Investment Banking', 'Corporate Development', 'Strategy & Operations', 'Equity Research'] },
  { name: 'Equity Research', keywords: ['equity research', 'research analyst', 'buy side', 'sell side'], similar: ['Investment Management', 'Sales & Trading', 'Investment Banking', 'Corporate Finance'] },
  { name: 'Sales & Trading', keywords: ['sales and trading', 's&t', 'trader', 'markets'], similar: ['Equity Research', 'Investment Banking', 'Investment Management', 'Corporate Finance'] },
  { name: 'Investment Management', keywords: ['investment management', 'asset management', 'portfolio manager', 'wealth management', 'hedge fund'], similar: ['Equity Research', 'Private Equity', 'Sales & Trading', 'Venture Capital'] },
  { name: 'Product Marketing', keywords: ['product marketing', 'pmm'], similar: ['Marketing', 'Go-to-Market', 'Product Management', 'Brand Management'] },
  { name: 'Brand Management', keywords: ['brand management', 'brand manager', 'marca', 'brand'], similar: ['Marketing', 'Product Marketing', 'Growth', 'General Management'] },
  { name: 'Growth', keywords: ['growth', 'growth marketing', 'user acquisition', 'crecimiento'], similar: ['Marketing', 'Product Management', 'Data & Analytics', 'Go-to-Market'] },
  { name: 'Sales', keywords: ['sales', 'account executive', 'ventas', 'account management'], similar: ['Business Development', 'Partnerships', 'Customer Success', 'Go-to-Market'] },
  { name: 'Customer Success', keywords: ['customer success', 'client success', 'account manager'], similar: ['Sales', 'Operations', 'Partnerships', 'Product Management'] },
  { name: 'Data & Analytics', keywords: ['data', 'analytics', 'data scientist', 'business intelligence', 'analista de datos'], similar: ['Product Management', 'Strategy & Operations', 'Growth', 'Data Science'] },
  { name: 'Data Science', keywords: ['data science', 'machine learning', 'ml', 'ai'], similar: ['Data & Analytics', 'Product Management', 'Software Engineering', 'Innovation'] },
  { name: 'Operations', keywords: ['operations', 'ops', 'operaciones', 'process improvement'], similar: ['Strategy & Operations', 'Supply Chain', 'General Management', 'Program Management'] },
  { name: 'Supply Chain', keywords: ['supply chain', 'logistics', 'procurement', 'cadena de suministro'], similar: ['Operations', 'Strategy & Operations', 'General Management', 'Management Consulting'] },
  { name: 'Program Management', keywords: ['program manager', 'project manager', 'tpm', 'pmo'], similar: ['Product Management', 'Operations', 'Strategy & Operations', 'General Management'] },
  { name: 'General Management', keywords: ['general management', 'general manager', 'gm', 'leadership development', 'rotational program'], similar: ['Strategy & Operations', 'Operations', 'Corporate Strategy', 'Brand Management'] },
  { name: 'Entrepreneurship', keywords: ['entrepreneur', 'founder', 'startup', 'emprendedor', 'emprendimiento'], similar: ['Venture Capital', 'Innovation', 'Product Management', 'Business Development'] },
  { name: 'UX & Design', keywords: ['ux', 'design', 'product design', 'user research', 'diseno'], similar: ['Product Management', 'Product Marketing', 'Growth', 'Innovation'] },
  { name: 'Software Engineering', keywords: ['software engineer', 'developer', 'engineering', 'swe', 'programmer'], similar: ['Product Management', 'Data Science', 'Program Management', 'UX & Design'] },
  { name: 'People & HR', keywords: ['hr', 'human resources', 'people', 'talent', 'recruiting', 'recursos humanos'], similar: ['Operations', 'General Management', 'Strategy & Operations', 'Customer Success'] },
];

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9&+ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Best matches for what was typed: name first, then words and keywords; at most `max`. */
export function searchCatalog(catalog: TaxonomyItem[], query: string, exclude: string[] = [], max = 6): TaxonomyItem[] {
  const q = norm(query);
  if (!q) return [];
  const taken = new Set(exclude.map((x) => x.toLowerCase()));
  const scored: Array<{ item: TaxonomyItem; score: number }> = [];
  for (const item of catalog) {
    if (taken.has(item.name.toLowerCase())) continue;
    const name = norm(item.name);
    const words = name.split(' ');
    const keys = item.keywords.map(norm);
    let score = 0;
    if (name.startsWith(q)) score = 100;
    else if (words.some((w) => w.startsWith(q))) score = 80;
    else if (keys.some((k) => k === q)) score = 75;
    else if (keys.some((k) => k.startsWith(q) || k.split(' ').some((w) => w.startsWith(q)))) score = 60;
    else if (q.length >= 3 && (name.includes(q) || keys.some((k) => k.includes(q)))) score = 30;
    if (score) scored.push({ item, score });
  }
  return scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name)).slice(0, max).map((s) => s.item);
}

/** Similar items to the ones found, not already chosen or shown. */
export function similarTo(catalog: TaxonomyItem[], found: TaxonomyItem[], exclude: string[] = [], max = 4): string[] {
  const taken = new Set([...exclude, ...found.map((f) => f.name)].map((x) => x.toLowerCase()));
  const names = new Set(catalog.map((c) => c.name));
  const out: string[] = [];
  for (const f of found.slice(0, 2)) for (const s of f.similar) if (names.has(s) && !taken.has(s.toLowerCase()) && !out.includes(s)) out.push(s);
  return out.slice(0, max);
}
