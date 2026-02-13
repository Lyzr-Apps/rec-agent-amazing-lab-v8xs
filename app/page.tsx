'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { KnowledgeBaseUpload } from '@/components/KnowledgeBaseUpload'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import {
  FiSend,
  FiSearch,
  FiShoppingCart,
  FiCheck,
  FiChevronDown,
  FiChevronUp,
  FiX,
  FiMessageSquare,
  FiPackage,
  FiLayers,
  FiDatabase,
  FiGrid,
  FiTag,
  FiDollarSign,
  FiStar,
  FiArrowRight,
  FiLoader,
  FiInfo,
  FiBookOpen,
  FiCpu,
} from 'react-icons/fi'
import { HiOutlineSparkles } from 'react-icons/hi'

// ============================================================
// CONSTANTS
// ============================================================
const AGENT_ID = '698f198491f31b6dcaa14343'
const RAG_ID = '698f196a869797813b07eb15'

// ============================================================
// TYPES
// ============================================================
interface Recommendation {
  productName: string
  tier: string
  price: number
  currency: string
  description: string
  keyFeatures: string[]
  bundleSavings: number | null
  crossSellSuggestion: string | null
  matchScore: number
  category: string
}

interface AgentResponse {
  summary: string
  recommendations: Recommendation[]
  followUpQuestion: string | null
}

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  content: string
  recommendations: Recommendation[]
  followUpQuestion: string | null
  timestamp: string
}

interface Preferences {
  budgetTier: string | null
  categories: string[]
  bundleDeals: boolean
}

interface CartItem extends Recommendation {
  quantity: number
}

// ============================================================
// SAMPLE DATA
// ============================================================
const SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 'sample-1',
    role: 'user',
    content: 'I need a good laptop for software development under $2000',
    recommendations: [],
    followUpQuestion: null,
    timestamp: new Date(Date.now() - 120000).toISOString(),
  },
  {
    id: 'sample-2',
    role: 'agent',
    content:
      'Based on your requirements for a development laptop under $2000, here are my top recommendations across different tiers. Each offers excellent performance for coding, compiling, and running development environments.',
    recommendations: [
      {
        productName: 'ThinkPad X1 Carbon Gen 11',
        tier: 'Premium',
        price: 1849,
        currency: 'USD',
        description:
          'Ultra-lightweight 14-inch business laptop with Intel i7-1365U, 32GB RAM, and 1TB SSD. Perfect for developers who travel frequently.',
        keyFeatures: [
          '14-inch 2.8K OLED display',
          '32GB LPDDR5 RAM',
          '1TB PCIe Gen4 SSD',
          'Intel i7-1365U processor',
          'Up to 15 hours battery life',
          'MIL-STD-810H durability rated',
        ],
        bundleSavings: null,
        crossSellSuggestion: 'Pair with ThinkPad USB-C Dock Gen 2 for a full desktop setup',
        matchScore: 92,
        category: 'Laptops',
      },
      {
        productName: 'MacBook Air M2 15-inch',
        tier: 'Standard',
        price: 1299,
        currency: 'USD',
        description:
          'Apple Silicon M2 chip with 8-core CPU and 10-core GPU. Fanless design with stunning 15.3-inch Liquid Retina display.',
        keyFeatures: [
          '15.3-inch Liquid Retina display',
          'Apple M2 chip',
          '16GB unified memory',
          '512GB SSD',
          'Up to 18 hours battery life',
          'MagSafe charging',
        ],
        bundleSavings: null,
        crossSellSuggestion: 'Add AppleCare+ for comprehensive coverage',
        matchScore: 88,
        category: 'Laptops',
      },
      {
        productName: 'ASUS VivoBook Pro 15',
        tier: 'Economy',
        price: 799,
        currency: 'USD',
        description:
          'Affordable yet powerful option with AMD Ryzen 7, 16GB RAM, and a vibrant OLED display. Great value for budget-conscious developers.',
        keyFeatures: [
          '15.6-inch OLED display',
          'AMD Ryzen 7 7735H',
          '16GB DDR5 RAM',
          '512GB SSD',
          'Backlit keyboard',
          'Fingerprint sensor',
        ],
        bundleSavings: null,
        crossSellSuggestion: 'Consider the Developer Essentials Bundle for keyboard and mouse',
        matchScore: 78,
        category: 'Laptops',
      },
      {
        productName: 'Developer Workstation Bundle',
        tier: 'Bundle',
        price: 1599,
        currency: 'USD',
        description:
          'Complete development setup: ASUS VivoBook Pro 15 + 27-inch 4K monitor + mechanical keyboard + ergonomic mouse.',
        keyFeatures: [
          'ASUS VivoBook Pro 15 laptop',
          '27-inch 4K IPS monitor',
          'Cherry MX mechanical keyboard',
          'Ergonomic wireless mouse',
          'USB-C hub with 7 ports',
          'Laptop stand included',
        ],
        bundleSavings: 340,
        crossSellSuggestion: null,
        matchScore: 85,
        category: 'Bundles',
      },
    ],
    followUpQuestion:
      'Would you prefer a macOS or Windows/Linux environment for your development work?',
    timestamp: new Date(Date.now() - 100000).toISOString(),
  },
]

const BUDGET_TIERS = ['Economy', 'Standard', 'Premium']
const CATEGORIES = ['Laptops', 'Accessories', 'Software', 'Peripherals', 'Bundles']

// ============================================================
// HELPERS
// ============================================================
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function getTierColor(tier: string): string {
  switch (tier) {
    case 'Premium':
      return 'bg-[hsl(27,61%,35%)] text-white'
    case 'Standard':
      return 'bg-[hsl(36,60%,31%)] text-white'
    case 'Economy':
      return 'bg-[hsl(30,50%,40%)] text-white'
    case 'Bundle':
      return 'bg-[hsl(20,45%,45%)] text-white'
    default:
      return 'bg-muted text-muted-foreground'
  }
}

function getTierBorderColor(tier: string): string {
  switch (tier) {
    case 'Premium':
      return 'border-[hsl(27,61%,35%)]/40'
    case 'Standard':
      return 'border-[hsl(36,60%,31%)]/40'
    case 'Economy':
      return 'border-[hsl(30,50%,40%)]/40'
    case 'Bundle':
      return 'border-[hsl(20,45%,45%)]/40'
    default:
      return 'border-border'
  }
}

function formatCurrency(price: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price)
  } catch {
    return `$${price}`
  }
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
}

// ============================================================
// SUB-COMPONENTS
// ============================================================

function LoadingCards() {
  return (
    <div className="space-y-3 mt-3">
      {[1, 2, 3].map((i) => (
        <Card key={i} className="bg-secondary border-border">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-40 bg-muted" />
              <Skeleton className="h-5 w-16 rounded-full bg-muted" />
            </div>
            <Skeleton className="h-4 w-full bg-muted" />
            <Skeleton className="h-4 w-3/4 bg-muted" />
            <div className="flex gap-2">
              <Skeleton className="h-3 w-24 bg-muted" />
              <Skeleton className="h-3 w-20 bg-muted" />
              <Skeleton className="h-3 w-28 bg-muted" />
            </div>
            <div className="flex items-center justify-between pt-2">
              <Skeleton className="h-6 w-20 bg-muted" />
              <Skeleton className="h-8 w-24 rounded-lg bg-muted" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function RecommendationCard({
  rec,
  onAddToCart,
  onCompareToggle,
  isComparing,
  onExpand,
}: {
  rec: Recommendation
  onAddToCart: (rec: Recommendation) => void
  onCompareToggle: (rec: Recommendation) => void
  isComparing: boolean
  onExpand: (rec: Recommendation) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const features = Array.isArray(rec?.keyFeatures) ? rec.keyFeatures : []

  return (
    <Card className={`bg-secondary border ${getTierBorderColor(rec?.tier ?? '')} transition-all duration-300 hover:shadow-lg`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-serif font-semibold text-base text-foreground tracking-wide">
                {rec?.productName ?? 'Untitled Product'}
              </h3>
              <Badge className={`${getTierColor(rec?.tier ?? '')} text-[10px] px-2 py-0`}>
                {rec?.tier ?? 'Standard'}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">{rec?.category ?? ''}</p>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-lg font-semibold text-accent">
              {formatCurrency(rec?.price ?? 0, rec?.currency ?? 'USD')}
            </p>
            {(rec?.bundleSavings ?? 0) > 0 && (
              <Badge variant="outline" className="text-[10px] border-green-600/50 text-green-500 mt-1">
                Save {formatCurrency(rec?.bundleSavings ?? 0, rec?.currency ?? 'USD')}
              </Badge>
            )}
          </div>
        </div>

        <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
          {rec?.description ?? ''}
        </p>

        {/* Match Score */}
        <div className="mt-3 flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Match</span>
          <div className="flex-1">
            <Progress value={rec?.matchScore ?? 0} className="h-1.5 bg-muted" />
          </div>
          <span className="text-xs font-medium text-accent">{rec?.matchScore ?? 0}%</span>
        </div>

        {/* Expandable Features */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-1 mt-3 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {expanded ? <FiChevronUp className="w-3 h-3" /> : <FiChevronDown className="w-3 h-3" />}
          {expanded ? 'Hide' : 'Show'} {features.length} features
        </button>

        {expanded && features.length > 0 && (
          <ul className="mt-2 space-y-1">
            {features.map((feat, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-foreground">
                <FiCheck className="w-3 h-3 text-accent mt-0.5 flex-shrink-0" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Cross-sell suggestion */}
        {rec?.crossSellSuggestion && (
          <p className="mt-2 text-xs text-muted-foreground italic flex items-start gap-1.5">
            <HiOutlineSparkles className="w-3 h-3 text-accent mt-0.5 flex-shrink-0" />
            {rec.crossSellSuggestion}
          </p>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 mt-3 pt-2 border-t border-border">
          <Button
            size="sm"
            variant="outline"
            className="text-xs h-7 flex-1"
            onClick={() => onExpand(rec)}
          >
            <FiInfo className="w-3 h-3 mr-1" />
            Details
          </Button>
          <Button
            size="sm"
            variant={isComparing ? 'default' : 'outline'}
            className={`text-xs h-7 ${isComparing ? 'bg-accent text-accent-foreground' : ''}`}
            onClick={() => onCompareToggle(rec)}
          >
            <FiLayers className="w-3 h-3 mr-1" />
            {isComparing ? 'Selected' : 'Compare'}
          </Button>
          <Button
            size="sm"
            className="text-xs h-7 flex-1 bg-accent text-accent-foreground hover:bg-accent/80"
            onClick={() => onAddToCart(rec)}
          >
            <FiShoppingCart className="w-3 h-3 mr-1" />
            Add
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function ComparisonDialog({
  open,
  onClose,
  items,
}: {
  open: boolean
  onClose: () => void
  items: Recommendation[]
}) {
  const safeItems = Array.isArray(items) ? items : []

  const allFeatures: string[] = []
  safeItems.forEach((item) => {
    const feats = Array.isArray(item?.keyFeatures) ? item.keyFeatures : []
    feats.forEach((f) => {
      if (!allFeatures.includes(f)) allFeatures.push(f)
    })
  })

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl bg-card border-border">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg tracking-wide">Product Comparison</DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            Compare {safeItems.length} selected products side by side
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh]">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left p-3 text-muted-foreground font-medium text-xs">Feature</th>
                  {safeItems.map((item, idx) => (
                    <th key={idx} className="text-left p-3 min-w-[180px]">
                      <div className="space-y-1">
                        <p className="font-serif font-semibold text-foreground">{item?.productName ?? 'Product'}</p>
                        <Badge className={`${getTierColor(item?.tier ?? '')} text-[10px]`}>{item?.tier ?? ''}</Badge>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border">
                  <td className="p-3 text-muted-foreground text-xs font-medium">Price</td>
                  {safeItems.map((item, idx) => (
                    <td key={idx} className="p-3 text-accent font-semibold">
                      {formatCurrency(item?.price ?? 0, item?.currency ?? 'USD')}
                      {(item?.bundleSavings ?? 0) > 0 && (
                        <span className="block text-green-500 text-xs font-normal mt-0.5">
                          Save {formatCurrency(item?.bundleSavings ?? 0, item?.currency ?? 'USD')}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-border">
                  <td className="p-3 text-muted-foreground text-xs font-medium">Match Score</td>
                  {safeItems.map((item, idx) => (
                    <td key={idx} className="p-3">
                      <div className="flex items-center gap-2">
                        <Progress value={item?.matchScore ?? 0} className="h-1.5 w-20 bg-muted" />
                        <span className="text-xs font-medium text-accent">{item?.matchScore ?? 0}%</span>
                      </div>
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-border">
                  <td className="p-3 text-muted-foreground text-xs font-medium">Category</td>
                  {safeItems.map((item, idx) => (
                    <td key={idx} className="p-3 text-xs text-foreground">{item?.category ?? ''}</td>
                  ))}
                </tr>
                {allFeatures.map((feature, fIdx) => (
                  <tr key={fIdx} className="border-b border-border">
                    <td className="p-3 text-muted-foreground text-xs">{feature}</td>
                    {safeItems.map((item, idx) => {
                      const hasFeature = Array.isArray(item?.keyFeatures) && item.keyFeatures.includes(feature)
                      return (
                        <td key={idx} className="p-3 text-center">
                          {hasFeature ? (
                            <FiCheck className="w-4 h-4 text-accent mx-auto" />
                          ) : (
                            <FiX className="w-4 h-4 text-muted-foreground/30 mx-auto" />
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}

function ProductDetailDialog({
  open,
  onClose,
  product,
  onAddToCart,
}: {
  open: boolean
  onClose: () => void
  product: Recommendation | null
  onAddToCart: (rec: Recommendation) => void
}) {
  if (!product) return null
  const features = Array.isArray(product?.keyFeatures) ? product.keyFeatures : []

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl tracking-wide">{product?.productName ?? 'Product'}</DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            {product?.category ?? ''} - {product?.tier ?? ''} Tier
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Badge className={`${getTierColor(product?.tier ?? '')} px-3 py-1`}>{product?.tier ?? ''}</Badge>
            <p className="text-2xl font-semibold text-accent font-serif">
              {formatCurrency(product?.price ?? 0, product?.currency ?? 'USD')}
            </p>
          </div>

          {(product?.bundleSavings ?? 0) > 0 && (
            <div className="bg-green-900/20 border border-green-800/30 rounded-lg p-3 text-center">
              <p className="text-green-400 text-sm font-medium">
                Bundle Savings: {formatCurrency(product?.bundleSavings ?? 0, product?.currency ?? 'USD')}
              </p>
            </div>
          )}

          <p className="text-sm text-foreground leading-relaxed">{product?.description ?? ''}</p>

          <div>
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Key Features</h4>
            <ul className="space-y-1.5">
              {features.map((feat, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-foreground">
                  <FiCheck className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">Match Score</span>
            <div className="flex-1">
              <Progress value={product?.matchScore ?? 0} className="h-2 bg-muted" />
            </div>
            <span className="text-sm font-semibold text-accent">{product?.matchScore ?? 0}%</span>
          </div>

          {product?.crossSellSuggestion && (
            <div className="bg-secondary rounded-lg p-3 flex items-start gap-2">
              <HiOutlineSparkles className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
              <p className="text-xs text-muted-foreground">{product.crossSellSuggestion}</p>
            </div>
          )}

          <Button
            className="w-full bg-accent text-accent-foreground hover:bg-accent/80"
            onClick={() => {
              onAddToCart(product)
              onClose()
            }}
          >
            <FiShoppingCart className="w-4 h-4 mr-2" />
            Add to Cart
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ============================================================
// MAIN PAGE
// ============================================================
export default function Page() {
  const [sessionId] = useState(() => generateId())

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  const [preferences, setPreferences] = useState<Preferences>({
    budgetTier: null,
    categories: [],
    bundleDeals: false,
  })

  const [cart, setCart] = useState<CartItem[]>([])
  const [showCart, setShowCart] = useState(false)

  const [compareItems, setCompareItems] = useState<Recommendation[]>([])
  const [showComparison, setShowComparison] = useState(false)

  const [detailProduct, setDetailProduct] = useState<Recommendation | null>(null)
  const [showDetail, setShowDetail] = useState(false)

  const [showSample, setShowSample] = useState(false)

  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [showKB, setShowKB] = useState(false)

  const chatEndRef = useRef<HTMLDivElement>(null)

  const displayMessages = showSample && messages.length === 0 ? SAMPLE_MESSAGES : messages

  const allRecommendations: Recommendation[] = []
  displayMessages.forEach((msg) => {
    if (Array.isArray(msg?.recommendations)) {
      msg.recommendations.forEach((r) => allRecommendations.push(r))
    }
  })

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [displayMessages.length, isLoading])

  const buildContextMessage = useCallback(
    (userMessage: string): string => {
      const parts: string[] = []
      if (preferences.budgetTier) {
        parts.push(`Budget tier preference: ${preferences.budgetTier}`)
      }
      if (preferences.categories.length > 0) {
        parts.push(`Categories of interest: ${preferences.categories.join(', ')}`)
      }
      if (preferences.bundleDeals) {
        parts.push('Interested in bundle deals and package savings')
      }
      if (parts.length > 0) {
        return `[User Preferences: ${parts.join('. ')}]\n\n${userMessage}`
      }
      return userMessage
    },
    [preferences]
  )

  const handleSend = useCallback(
    async (messageOverride?: string) => {
      const message = messageOverride ?? inputValue.trim()
      if (!message || isLoading) return

      setError(null)
      setInputValue('')

      const userMsg: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: message,
        recommendations: [],
        followUpQuestion: null,
        timestamp: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, userMsg])
      setIsLoading(true)
      setActiveAgentId(AGENT_ID)

      try {
        const contextMessage = buildContextMessage(message)
        const result = await callAIAgent(contextMessage, AGENT_ID, { session_id: sessionId })

        if (result.success) {
          const agentData = result?.response?.result
          let parsed: AgentResponse

          if (typeof agentData === 'string') {
            try {
              parsed = JSON.parse(agentData)
            } catch {
              parsed = { summary: agentData, recommendations: [], followUpQuestion: null }
            }
          } else if (agentData && typeof agentData === 'object') {
            parsed = agentData as AgentResponse
          } else {
            const fallbackText = result?.response?.message ?? 'No response received'
            parsed = { summary: fallbackText, recommendations: [], followUpQuestion: null }
          }

          const agentMsg: ChatMessage = {
            id: generateId(),
            role: 'agent',
            content: parsed?.summary ?? '',
            recommendations: Array.isArray(parsed?.recommendations) ? parsed.recommendations : [],
            followUpQuestion: parsed?.followUpQuestion ?? null,
            timestamp: new Date().toISOString(),
          }
          setMessages((prev) => [...prev, agentMsg])
        } else {
          setError(result?.error ?? 'Failed to get recommendations. Please try again.')
        }
      } catch {
        setError('Network error. Please check your connection and try again.')
      } finally {
        setIsLoading(false)
        setActiveAgentId(null)
      }
    },
    [inputValue, isLoading, buildContextMessage, sessionId]
  )

  const handleAddToCart = useCallback((rec: Recommendation) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productName === rec.productName)
      if (existing) {
        return prev.map((item) =>
          item.productName === rec.productName ? { ...item, quantity: item.quantity + 1 } : item
        )
      }
      return [...prev, { ...rec, quantity: 1 }]
    })
  }, [])

  const handleRemoveFromCart = useCallback((productName: string) => {
    setCart((prev) => prev.filter((item) => item.productName !== productName))
  }, [])

  const handleCompareToggle = useCallback((rec: Recommendation) => {
    setCompareItems((prev) => {
      const exists = prev.find((item) => item.productName === rec.productName)
      if (exists) {
        return prev.filter((item) => item.productName !== rec.productName)
      }
      if (prev.length >= 4) return prev
      return [...prev, rec]
    })
  }, [])

  const toggleBudgetTier = useCallback((tier: string) => {
    setPreferences((prev) => ({
      ...prev,
      budgetTier: prev.budgetTier === tier ? null : tier,
    }))
  }, [])

  const toggleCategory = useCallback((cat: string) => {
    setPreferences((prev) => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter((c) => c !== cat)
        : [...prev.categories, cat],
    }))
  }, [])

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      {/* ================================================ */}
      {/* SIDEBAR */}
      {/* ================================================ */}
      <aside className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 fixed lg:static inset-y-0 left-0 z-40 w-80 bg-sidebar border-r border-sidebar-border flex flex-col transition-transform duration-300`}>
        <div className="p-5 border-b border-sidebar-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-accent/20 flex items-center justify-center">
                <FiPackage className="w-5 h-5 text-accent" />
              </div>
              <div>
                <h1 className="font-serif text-lg font-semibold tracking-wide text-sidebar-foreground">Product Advisor</h1>
                <p className="text-[10px] text-muted-foreground tracking-wider uppercase">AI Recommendations</p>
              </div>
            </div>
            <button
              className="lg:hidden text-muted-foreground hover:text-foreground"
              onClick={() => setSidebarOpen(false)}
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-4 space-y-5">
            {/* Preferences Summary */}
            <div>
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                <FiGrid className="w-3 h-3" />
                Your Preferences
              </h3>
              <Card className="bg-sidebar-accent border-sidebar-border">
                <CardContent className="p-3">
                  {preferences.budgetTier || preferences.categories.length > 0 || preferences.bundleDeals ? (
                    <div className="space-y-2 text-xs text-sidebar-foreground">
                      {preferences.budgetTier && (
                        <div className="flex items-center gap-2">
                          <FiDollarSign className="w-3 h-3 text-accent" />
                          <span>Budget: {preferences.budgetTier}</span>
                        </div>
                      )}
                      {preferences.categories.length > 0 && (
                        <div className="flex items-center gap-2">
                          <FiTag className="w-3 h-3 text-accent" />
                          <span>{preferences.categories.join(', ')}</span>
                        </div>
                      )}
                      {preferences.bundleDeals && (
                        <div className="flex items-center gap-2">
                          <FiLayers className="w-3 h-3 text-accent" />
                          <span>Bundle deals active</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No preferences set. Use the filters below to refine recommendations.</p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Budget Tier Filter */}
            <div>
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                <FiDollarSign className="w-3 h-3" />
                Budget Tier
              </h3>
              <div className="flex flex-wrap gap-2">
                {BUDGET_TIERS.map((tier) => (
                  <button
                    key={tier}
                    onClick={() => toggleBudgetTier(tier)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${preferences.budgetTier === tier ? `${getTierColor(tier)} shadow-md` : 'bg-sidebar-accent text-sidebar-foreground hover:bg-muted'}`}
                  >
                    {tier}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Filter */}
            <div>
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                <FiTag className="w-3 h-3" />
                Categories
              </h3>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => toggleCategory(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${preferences.categories.includes(cat) ? 'bg-accent text-accent-foreground shadow-md' : 'bg-sidebar-accent text-sidebar-foreground hover:bg-muted'}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Bundle Deals Toggle */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FiLayers className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-xs font-medium text-sidebar-foreground">Bundle Deals</span>
              </div>
              <Switch
                checked={preferences.bundleDeals}
                onCheckedChange={(checked) =>
                  setPreferences((prev) => ({ ...prev, bundleDeals: checked }))
                }
              />
            </div>

            <Separator className="bg-sidebar-border" />

            {/* Knowledge Base Upload */}
            <div>
              <button
                onClick={() => setShowKB(!showKB)}
                className="flex items-center justify-between w-full text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 hover:text-foreground transition-colors"
              >
                <span className="flex items-center gap-2">
                  <FiDatabase className="w-3 h-3" />
                  Knowledge Base
                </span>
                {showKB ? <FiChevronUp className="w-3 h-3" /> : <FiChevronDown className="w-3 h-3" />}
              </button>
              {showKB && (
                <KnowledgeBaseUpload ragId={RAG_ID} className="mt-2" />
              )}
            </div>

            <Separator className="bg-sidebar-border" />

            {/* Recently Viewed */}
            {allRecommendations.length > 0 && (
              <div>
                <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                  <FiBookOpen className="w-3 h-3" />
                  Recent Products
                </h3>
                <div className="space-y-1.5">
                  {allRecommendations.slice(0, 5).map((rec, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setDetailProduct(rec)
                        setShowDetail(true)
                      }}
                      className="w-full text-left flex items-center gap-2 p-2 rounded-lg hover:bg-sidebar-accent transition-colors group"
                    >
                      <div className="w-6 h-6 rounded bg-muted flex items-center justify-center flex-shrink-0">
                        <FiStar className="w-3 h-3 text-accent" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-sidebar-foreground truncate group-hover:text-foreground">{rec?.productName ?? ''}</p>
                        <p className="text-[10px] text-muted-foreground">{formatCurrency(rec?.price ?? 0, rec?.currency ?? 'USD')}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Agent Info */}
            <div>
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                <FiCpu className="w-3 h-3" />
                Agent Info
              </h3>
              <Card className="bg-sidebar-accent border-sidebar-border">
                <CardContent className="p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${activeAgentId ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/40'}`} />
                    <span className="text-xs text-sidebar-foreground">Product Recommendation Agent</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    AI-powered product advisor providing personalized recommendations across tiers with match scoring and bundle analysis.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </ScrollArea>
      </aside>

      {/* Sidebar overlay on mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ================================================ */}
      {/* MAIN CHAT AREA */}
      {/* ================================================ */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Chat Header */}
        <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4 flex-shrink-0">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden text-muted-foreground hover:text-foreground"
              onClick={() => setSidebarOpen(true)}
            >
              <FiGrid className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <FiMessageSquare className="w-4 h-4 text-accent" />
              <h2 className="font-serif font-semibold text-foreground tracking-wide">Product Advisor</h2>
            </div>
            {activeAgentId && (
              <Badge variant="outline" className="text-[10px] border-accent/40 text-accent">
                <FiLoader className="w-3 h-3 mr-1 animate-spin" />
                Analyzing
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground hidden sm:inline">Sample Data</span>
              <Switch
                checked={showSample}
                onCheckedChange={setShowSample}
              />
            </div>

            {compareItems.length >= 2 && (
              <Button
                size="sm"
                variant="outline"
                className="text-xs h-8 border-accent/40 text-accent hover:bg-accent/10"
                onClick={() => setShowComparison(true)}
              >
                <FiLayers className="w-3 h-3 mr-1" />
                Compare ({compareItems.length})
              </Button>
            )}

            <button
              onClick={() => setShowCart(!showCart)}
              className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary hover:bg-muted transition-colors"
            >
              <FiShoppingCart className="w-4 h-4 text-foreground" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-accent text-accent-foreground text-[10px] font-semibold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Chat Messages Area */}
        <div className="flex-1 overflow-y-auto relative">
          <div className="max-w-3xl mx-auto p-4 space-y-4 pb-4">
            {/* Empty state */}
            {displayMessages.length === 0 && !isLoading && (
              <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
                <div className="w-16 h-16 rounded-2xl bg-accent/10 flex items-center justify-center mb-6">
                  <HiOutlineSparkles className="w-8 h-8 text-accent" />
                </div>
                <h2 className="font-serif text-2xl font-semibold text-foreground tracking-wide mb-2">Welcome to Product Advisor</h2>
                <p className="text-sm text-muted-foreground max-w-md leading-relaxed mb-6">
                  Describe what you are looking for and receive personalized product recommendations across different tiers and budgets. Use the sidebar filters to refine your search.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-md">
                  {[
                    'I need a laptop for software development under $2000',
                    'What are the best noise-cancelling headphones?',
                    'Recommend a complete home office setup',
                    'Compare budget vs premium mechanical keyboards',
                  ].map((suggestion, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSend(suggestion)}
                      className="text-left p-3 rounded-lg bg-card border border-border hover:border-accent/40 hover:bg-secondary transition-all duration-200 group"
                    >
                      <p className="text-xs text-foreground group-hover:text-accent transition-colors">{suggestion}</p>
                      <FiArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-accent mt-1 transition-colors" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Messages */}
            {displayMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-full ${msg.role === 'user' ? 'max-w-[75%]' : 'w-full'}`}>
                  <div
                    className={`rounded-xl px-4 py-3 ${msg.role === 'user' ? 'bg-accent text-accent-foreground ml-auto' : 'bg-card border border-border'}`}
                  >
                    {msg.role === 'user' ? (
                      <p className="text-sm leading-relaxed">{msg.content}</p>
                    ) : (
                      <div>
                        {msg.content && renderMarkdown(msg.content)}
                      </div>
                    )}
                  </div>

                  {msg.role === 'agent' && Array.isArray(msg.recommendations) && msg.recommendations.length > 0 && (
                    <div className="mt-3 space-y-3">
                      {msg.recommendations.map((rec, idx) => (
                        <RecommendationCard
                          key={idx}
                          rec={rec}
                          onAddToCart={handleAddToCart}
                          onCompareToggle={handleCompareToggle}
                          isComparing={compareItems.some((c) => c.productName === rec?.productName)}
                          onExpand={(r) => {
                            setDetailProduct(r)
                            setShowDetail(true)
                          }}
                        />
                      ))}
                    </div>
                  )}

                  {msg.role === 'agent' && msg.followUpQuestion && (
                    <button
                      onClick={() => handleSend(msg.followUpQuestion ?? '')}
                      className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary border border-border hover:border-accent/40 hover:bg-muted transition-all duration-200 group"
                    >
                      <HiOutlineSparkles className="w-3 h-3 text-accent" />
                      <span className="text-xs text-foreground group-hover:text-accent transition-colors">{msg.followUpQuestion}</span>
                    </button>
                  )}

                  <p className={`text-[10px] text-muted-foreground mt-1.5 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                    {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </p>
                </div>
              </div>
            ))}

            {/* Loading state */}
            {isLoading && (
              <div className="flex justify-start">
                <div className="w-full">
                  <div className="bg-card border border-border rounded-xl px-4 py-3">
                    <div className="flex items-center gap-2">
                      <FiLoader className="w-4 h-4 text-accent animate-spin" />
                      <span className="text-sm text-muted-foreground">Finding the best recommendations for you...</span>
                    </div>
                  </div>
                  <LoadingCards />
                </div>
              </div>
            )}

            {/* Error state */}
            {error && (
              <div className="flex justify-center">
                <div className="bg-destructive/10 border border-destructive/30 rounded-xl px-4 py-3 max-w-md text-center">
                  <p className="text-sm text-destructive">{error}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2 text-xs border-destructive/30 text-destructive hover:bg-destructive/10"
                    onClick={() => setError(null)}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="border-t border-border bg-card p-4 flex-shrink-0">
          <div className="max-w-3xl mx-auto">
            {(preferences.budgetTier || preferences.categories.length > 0 || preferences.bundleDeals) && (
              <div className="flex items-center gap-2 flex-wrap mb-3">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Active filters:</span>
                {preferences.budgetTier && (
                  <Badge variant="outline" className="text-[10px] border-accent/30 text-accent">
                    {preferences.budgetTier}
                    <button onClick={() => setPreferences((p) => ({ ...p, budgetTier: null }))} className="ml-1">
                      <FiX className="w-2.5 h-2.5" />
                    </button>
                  </Badge>
                )}
                {preferences.categories.map((cat) => (
                  <Badge key={cat} variant="outline" className="text-[10px] border-accent/30 text-accent">
                    {cat}
                    <button onClick={() => toggleCategory(cat)} className="ml-1">
                      <FiX className="w-2.5 h-2.5" />
                    </button>
                  </Badge>
                ))}
                {preferences.bundleDeals && (
                  <Badge variant="outline" className="text-[10px] border-accent/30 text-accent">
                    Bundles
                    <button onClick={() => setPreferences((p) => ({ ...p, bundleDeals: false }))} className="ml-1">
                      <FiX className="w-2.5 h-2.5" />
                    </button>
                  </Badge>
                )}
              </div>
            )}
            <div className="flex items-center gap-2">
              <div className="flex-1 relative">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleSend()
                    }
                  }}
                  placeholder="Describe what you are looking for..."
                  className="pl-10 pr-4 h-11 bg-background border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-accent"
                  disabled={isLoading}
                />
              </div>
              <Button
                onClick={() => handleSend()}
                disabled={!inputValue.trim() || isLoading}
                className="h-11 px-5 bg-accent text-accent-foreground hover:bg-accent/80 disabled:opacity-50"
              >
                {isLoading ? (
                  <FiLoader className="w-4 h-4 animate-spin" />
                ) : (
                  <FiSend className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>
        </div>
      </main>

      {/* ================================================ */}
      {/* CART PANEL */}
      {/* ================================================ */}
      {showCart && (
        <aside className="w-80 border-l border-border bg-card flex flex-col flex-shrink-0 fixed right-0 inset-y-0 z-40 lg:static">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FiShoppingCart className="w-4 h-4 text-accent" />
              <h3 className="font-serif font-semibold text-foreground tracking-wide">Cart</h3>
              <Badge variant="secondary" className="text-[10px]">{cartCount}</Badge>
            </div>
            <button onClick={() => setShowCart(false)} className="text-muted-foreground hover:text-foreground">
              <FiX className="w-4 h-4" />
            </button>
          </div>
          <ScrollArea className="flex-1">
            <div className="p-4 space-y-3">
              {cart.length === 0 ? (
                <div className="text-center py-8">
                  <FiShoppingCart className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">Your cart is empty</p>
                  <p className="text-xs text-muted-foreground mt-1">Add products from recommendations</p>
                </div>
              ) : (
                cart.map((item, idx) => (
                  <Card key={idx} className="bg-secondary border-border">
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground truncate">{item?.productName ?? ''}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge className={`${getTierColor(item?.tier ?? '')} text-[9px] px-1.5 py-0`}>{item?.tier ?? ''}</Badge>
                            <span className="text-xs text-muted-foreground">x{item?.quantity ?? 1}</span>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-sm font-semibold text-accent">{formatCurrency((item?.price ?? 0) * (item?.quantity ?? 1), item?.currency ?? 'USD')}</p>
                          <button
                            onClick={() => handleRemoveFromCart(item?.productName ?? '')}
                            className="text-destructive hover:text-destructive/80 text-xs mt-1"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </ScrollArea>
          {cart.length > 0 && (
            <div className="p-4 border-t border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Total</span>
                <span className="text-lg font-serif font-semibold text-accent">{formatCurrency(cartTotal, 'USD')}</span>
              </div>
              <Button className="w-full bg-accent text-accent-foreground hover:bg-accent/80">
                Checkout
              </Button>
            </div>
          )}
        </aside>
      )}

      {/* ================================================ */}
      {/* DIALOGS */}
      {/* ================================================ */}
      <ComparisonDialog
        open={showComparison}
        onClose={() => setShowComparison(false)}
        items={compareItems}
      />
      <ProductDetailDialog
        open={showDetail}
        onClose={() => setShowDetail(false)}
        product={detailProduct}
        onAddToCart={handleAddToCart}
      />
    </div>
  )
}
