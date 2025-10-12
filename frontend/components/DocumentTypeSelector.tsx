'use client';

import { useState, useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Search,
  Clock,
  Filter,
  Star,
  Zap,
  Users,
  Settings,
  BarChart3,
} from 'lucide-react';

// Document type configuration (moved from backend for frontend use)
interface DocumentTypeConfig {
  id: string;
  name: string;
  description: string;
  category: 'technical' | 'user' | 'operational' | 'business';
  icon: string;
  complexity: 'basic' | 'intermediate' | 'advanced' | 'expert';
  estimatedTime: string;
  prerequisites: string[];
  outputs: string[];
  tags: string[];
  priority: number;
  beta?: boolean;
}

const DOCUMENT_TYPES: Record<string, DocumentTypeConfig> = {
  'release-notes': {
    id: 'release-notes',
    name: 'Release Notes',
    description:
      'Comprehensive changelog documenting new features, bug fixes, and breaking changes across versions',
    category: 'business',
    icon: '📋',
    complexity: 'basic',
    estimatedTime: '2-3 minutes',
    prerequisites: ['Codebase history', 'Version control'],
    outputs: [
      'Chronological changelog',
      'Breaking changes summary',
      'Feature highlights',
    ],
    tags: ['changelog', 'versioning', 'releases'],
    priority: 1,
  },

  'application-overview': {
    id: 'application-overview',
    name: 'Application Overview',
    description:
      'High-level architectural overview covering system purpose, core modules, and key functionality',
    category: 'technical',
    icon: '🏗️',
    complexity: 'intermediate',
    estimatedTime: '3-5 minutes',
    prerequisites: ['Source code structure', 'Main application files'],
    outputs: ['Architecture summary', 'Module breakdown', 'Technology stack'],
    tags: ['architecture', 'overview', 'onboarding'],
    priority: 2,
  },

  'api-documentation': {
    id: 'api-documentation',
    name: 'API Documentation',
    description:
      'Enterprise-grade REST API documentation with OpenAPI 3.0 compliance, including endpoints, schemas, and examples',
    category: 'technical',
    icon: '🔌',
    complexity: 'expert',
    estimatedTime: '5-8 minutes',
    prerequisites: [
      'API endpoints detected',
      'Route definitions',
      'Request/response schemas',
    ],
    outputs: [
      'OpenAPI specification',
      'Endpoint catalog',
      'Authentication guide',
      'Error handling',
    ],
    tags: ['api', 'rest', 'openapi', 'endpoints'],
    priority: 3,
  },

  'code-reference': {
    id: 'code-reference',
    name: 'Code Reference',
    description:
      'Comprehensive code documentation covering classes, functions, interfaces, and modules with usage examples',
    category: 'technical',
    icon: '📚',
    complexity: 'expert',
    estimatedTime: '8-12 minutes',
    prerequisites: [
      'Source code parsing',
      'Function signatures',
      'Class definitions',
    ],
    outputs: [
      'Function catalog',
      'Class hierarchy',
      'Type definitions',
      'Usage examples',
    ],
    tags: ['code', 'reference', 'functions', 'classes'],
    priority: 4,
  },

  'architecture-guide': {
    id: 'architecture-guide',
    name: 'Architecture Guide',
    description:
      'Enterprise architecture documentation following C4 model with system context, containers, and components',
    category: 'technical',
    icon: '🏛️',
    complexity: 'expert',
    estimatedTime: '10-15 minutes',
    prerequisites: [
      'System analysis',
      'Component mapping',
      'Dependency analysis',
    ],
    outputs: [
      'C4 diagrams',
      'System context',
      'Component catalog',
      'Design principles',
    ],
    tags: ['architecture', 'c4-model', 'design', 'enterprise'],
    priority: 5,
  },

  'security-guide': {
    id: 'security-guide',
    name: 'Security Guide',
    description:
      'Comprehensive security documentation covering authentication, authorization, data protection, and threat mitigation',
    category: 'operational',
    icon: '🔒',
    complexity: 'expert',
    estimatedTime: '6-10 minutes',
    prerequisites: [
      'Security implementations',
      'Authentication code',
      'Authorization logic',
    ],
    outputs: [
      'Security controls',
      'Threat model',
      'Compliance checklist',
      'Security testing',
    ],
    tags: ['security', 'authentication', 'compliance', 'owasp'],
    priority: 6,
  },

  'testing-guide': {
    id: 'testing-guide',
    name: 'Testing Guide',
    description:
      'Complete testing strategy documentation including unit, integration, and end-to-end testing approaches',
    category: 'technical',
    icon: '🧪',
    complexity: 'advanced',
    estimatedTime: '5-8 minutes',
    prerequisites: [
      'Test files detected',
      'Testing framework',
      'Coverage data',
    ],
    outputs: [
      'Testing strategy',
      'Test pyramid',
      'Coverage reports',
      'Quality gates',
    ],
    tags: ['testing', 'quality', 'automation', 'coverage'],
    priority: 7,
  },

  'deployment-guide': {
    id: 'deployment-guide',
    name: 'Deployment Guide',
    description:
      'Production deployment documentation covering CI/CD, infrastructure, monitoring, and operational procedures',
    category: 'operational',
    icon: '🚀',
    complexity: 'expert',
    estimatedTime: '8-12 minutes',
    prerequisites: [
      'Deployment configuration',
      'Infrastructure code',
      'CI/CD setup',
    ],
    outputs: [
      'Deployment procedures',
      'Infrastructure guide',
      'Monitoring setup',
      'Runbooks',
    ],
    tags: ['deployment', 'devops', 'infrastructure', 'operations'],
    priority: 8,
  },

  'user-manual': {
    id: 'user-manual',
    name: 'User Manual',
    description:
      'End-user documentation with step-by-step guides, feature explanations, and troubleshooting for application users',
    category: 'user',
    icon: '👥',
    complexity: 'intermediate',
    estimatedTime: '4-7 minutes',
    prerequisites: [
      'User interface code',
      'Public endpoints',
      'Feature implementations',
    ],
    outputs: [
      'User workflows',
      'Feature guides',
      'FAQ section',
      'Troubleshooting',
    ],
    tags: ['user-guide', 'manual', 'features', 'help'],
    priority: 9,
  },

  'developer-guide': {
    id: 'developer-guide',
    name: 'Developer Guide',
    description:
      'Comprehensive onboarding guide for new developers including setup, contribution guidelines, and coding standards',
    category: 'technical',
    icon: '💻',
    complexity: 'advanced',
    estimatedTime: '6-10 minutes',
    prerequisites: [
      'Development setup',
      'Contribution guidelines',
      'Code standards',
    ],
    outputs: [
      'Onboarding guide',
      'Development setup',
      'Contribution workflow',
      'Code standards',
    ],
    tags: ['onboarding', 'development', 'contribution', 'standards'],
    priority: 10,
  },

  troubleshooting: {
    id: 'troubleshooting',
    name: 'Troubleshooting Guide',
    description:
      'Diagnostic and problem-resolution documentation with common issues, error codes, and solution procedures',
    category: 'operational',
    icon: '🔧',
    complexity: 'advanced',
    estimatedTime: '5-8 minutes',
    prerequisites: ['Error handling code', 'Log analysis', 'Common issues'],
    outputs: [
      'Issue catalog',
      'Diagnostic procedures',
      'Resolution steps',
      'Escalation paths',
    ],
    tags: ['troubleshooting', 'diagnostics', 'support', 'issues'],
    priority: 11,
  },

  'performance-guide': {
    id: 'performance-guide',
    name: 'Performance Guide',
    description:
      'Performance optimization documentation with benchmarks, profiling data, and scaling strategies',
    category: 'technical',
    icon: '⚡',
    complexity: 'expert',
    estimatedTime: '7-11 minutes',
    prerequisites: [
      'Performance metrics',
      'Async operations',
      'Complexity analysis',
    ],
    outputs: [
      'Performance benchmarks',
      'Optimization strategies',
      'Scaling guide',
      'Monitoring',
    ],
    tags: ['performance', 'optimization', 'benchmarks', 'scaling'],
    priority: 12,
  },

  'migration-guide': {
    id: 'migration-guide',
    name: 'Migration Guide',
    description:
      'Version upgrade and migration documentation with breaking changes, compatibility matrix, and migration scripts',
    category: 'technical',
    icon: '🔄',
    complexity: 'expert',
    estimatedTime: '6-9 minutes',
    prerequisites: [
      'Version differences',
      'Deprecated features',
      'Migration requirements',
    ],
    outputs: [
      'Migration procedures',
      'Compatibility matrix',
      'Breaking changes',
      'Migration scripts',
    ],
    tags: ['migration', 'upgrade', 'compatibility', 'versioning'],
    priority: 13,
  },
};

const CATEGORIES = {
  technical: { name: 'Technical Documentation', icon: Settings, color: 'blue' },
  user: { name: 'User Documentation', icon: Users, color: 'green' },
  operational: {
    name: 'Operational Documentation',
    icon: Settings,
    color: 'orange',
  },
  business: {
    name: 'Business Documentation',
    icon: BarChart3,
    color: 'purple',
  },
} as const;

const COMPLEXITY_COLORS = {
  basic: 'bg-green-100 text-green-800 border-green-200',
  intermediate: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  advanced: 'bg-orange-100 text-orange-800 border-orange-200',
  expert: 'bg-red-100 text-red-800 border-red-200',
} as const;

interface DocumentTypeSelectorProps {
  selectedTypes: Record<string, boolean>;
  onSelectionChange: (selected: Record<string, boolean>) => void;
  maxSelections?: number;
  showRecommended?: boolean;
}

export default function DocumentTypeSelector({
  selectedTypes,
  onSelectionChange,
  maxSelections = 5,
  showRecommended = true,
}: DocumentTypeSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [complexityFilter, setComplexityFilter] = useState<string>('all');

  const selectedCount = Object.values(selectedTypes).filter(Boolean).length;

  const filteredTypes = useMemo(() => {
    let types = Object.values(DOCUMENT_TYPES);

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      types = types.filter(
        (type) =>
          type.name.toLowerCase().includes(query) ||
          type.description.toLowerCase().includes(query) ||
          type.tags.some((tag) => tag.toLowerCase().includes(query))
      );
    }

    // Apply category filter
    if (activeCategory !== 'all') {
      types = types.filter((type) => type.category === activeCategory);
    }

    // Apply complexity filter
    if (complexityFilter !== 'all') {
      types = types.filter((type) => type.complexity === complexityFilter);
    }

    return types.sort((a, b) => a.priority - b.priority);
  }, [searchQuery, activeCategory, complexityFilter]);

  const recommendedTypes = useMemo(() => {
    return Object.values(DOCUMENT_TYPES)
      .filter((type) => type.priority <= 5)
      .sort((a, b) => a.priority - b.priority);
  }, []);

  const handleTypeToggle = (typeId: string) => {
    const newSelected = { ...selectedTypes };

    if (newSelected[typeId]) {
      // Unselecting
      newSelected[typeId] = false;
    } else {
      // Selecting
      if (selectedCount >= maxSelections) {
        return; // Prevent selection if at max
      }
      newSelected[typeId] = true;
    }

    onSelectionChange(newSelected);
  };

  const handleSelectRecommended = () => {
    const newSelected = { ...selectedTypes };
    recommendedTypes.slice(0, maxSelections).forEach((type) => {
      newSelected[type.id] = true;
    });
    onSelectionChange(newSelected);
  };

  const handleClearAll = () => {
    const newSelected = Object.keys(selectedTypes).reduce(
      (acc, key) => {
        acc[key] = false;
        return acc;
      },
      {} as Record<string, boolean>
    );
    onSelectionChange(newSelected);
  };

  const renderDocumentListItem = (type: DocumentTypeConfig) => {
    const isSelected = selectedTypes[type.id];
    const isDisabled = !isSelected && selectedCount >= maxSelections;

    return (
      <div
        key={type.id}
        className={`group cursor-pointer transition-all duration-200 rounded-lg border p-3 sm:p-4 ${
          isSelected
            ? 'border-primary bg-primary/5 shadow-sm'
            : isDisabled
              ? 'opacity-50 cursor-not-allowed border-muted'
              : 'border-muted hover:border-primary/50 hover:bg-accent/5'
        }`}
        onClick={() => !isDisabled && handleTypeToggle(type.id)}
      >
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Icon and Checkbox */}
          <div className="flex items-center gap-3">
            <Checkbox
              checked={isSelected}
              disabled={isDisabled}
              className="flex-shrink-0"
              onClick={(e) => e.stopPropagation()}
            />
            <div className="text-lg sm:text-xl flex-shrink-0">{type.icon}</div>
          </div>

          {/* Main Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                {/* Title and Beta Badge */}
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="font-medium text-sm sm:text-base truncate">
                    {type.name}
                  </h4>
                  {type.beta && (
                    <Badge
                      variant="secondary"
                      className="text-xs hidden sm:inline-flex"
                    >
                      Beta
                    </Badge>
                  )}
                </div>

                {/* Description */}
                <p className="text-xs sm:text-sm text-muted-foreground line-clamp-1 sm:line-clamp-2 mb-2">
                  {type.description}
                </p>

                {/* Badges and Meta Info */}
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={`text-xs ${COMPLEXITY_COLORS[type.complexity]}`}
                  >
                    {type.complexity}
                  </Badge>
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {type.estimatedTime}
                  </span>
                  <span className="text-xs text-muted-foreground hidden sm:inline">
                    {type.category}
                  </span>
                </div>
              </div>

              {/* Prerequisites and Outputs - Compact */}
              <div className="hidden lg:flex flex-col gap-1 text-right">
                <div className="flex gap-1 justify-end">
                  {type.prerequisites.slice(0, 1).map((prereq) => (
                    <Badge key={prereq} variant="outline" className="text-xs">
                      {prereq}
                    </Badge>
                  ))}
                  {type.prerequisites.length > 1 && (
                    <Badge variant="outline" className="text-xs">
                      +{type.prerequisites.length - 1}
                    </Badge>
                  )}
                </div>
                <div className="flex gap-1 justify-end">
                  {type.outputs.slice(0, 1).map((output) => (
                    <Badge key={output} variant="secondary" className="text-xs">
                      {output}
                    </Badge>
                  ))}
                  {type.outputs.length > 1 && (
                    <Badge variant="secondary" className="text-xs">
                      +{type.outputs.length - 1}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">Select Documentation Types</h3>
          <p className="text-sm text-muted-foreground">
            Choose up to {maxSelections} document types to generate (
            {selectedCount}/{maxSelections} selected)
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          {showRecommended && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleSelectRecommended}
              disabled={selectedCount > 0}
              className="w-full sm:w-auto"
            >
              <Star className="w-4 h-4 mr-2" />
              <span className="hidden xs:inline">Select </span>Recommended
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleClearAll}
            disabled={selectedCount === 0}
            className="w-full sm:w-auto"
          >
            Clear All
          </Button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search documentation types..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={complexityFilter}
            onChange={(e) => setComplexityFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 border border-input bg-background rounded-md text-sm"
          >
            <option value="all">All Complexities</option>
            <option value="basic">Basic</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
            <option value="expert">Expert</option>
          </select>
        </div>
      </div>

      {/* Category Tabs */}
      <Tabs value={activeCategory} onValueChange={setActiveCategory}>
        <div className="w-full overflow-x-auto">
          <TabsList className="grid grid-cols-5 min-w-[500px] w-full">
            <TabsTrigger value="all" className="text-xs sm:text-sm">
              <span className="sm:hidden">All</span>
              <span className="hidden sm:inline">All Types</span>
            </TabsTrigger>
            {Object.entries(CATEGORIES).map(([key, category]) => {
              const Icon = category.icon;
              return (
                <TabsTrigger
                  key={key}
                  value={key}
                  className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm"
                >
                  <Icon className="w-3 h-3 sm:w-4 sm:h-4" />
                  <span className="truncate">
                    {category.name.split(' ')[0]}
                  </span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

        <TabsContent value="all" className="mt-4 sm:mt-6">
          {/* List Header - Desktop Only */}
          <div className="hidden lg:grid grid-cols-12 gap-4 px-4 py-2 text-xs font-medium text-muted-foreground border-b">
            <div className="col-span-6">Documentation Type</div>
            <div className="col-span-2">Complexity</div>
            <div className="col-span-2">Time</div>
            <div className="col-span-2 text-right">Requirements</div>
          </div>

          <ScrollArea className="h-[400px] sm:h-[500px] lg:h-[600px]">
            <div className="space-y-2 pr-2 sm:pr-4">
              {filteredTypes.map(renderDocumentListItem)}
            </div>
          </ScrollArea>
        </TabsContent>

        {Object.keys(CATEGORIES).map((category) => (
          <TabsContent key={category} value={category} className="mt-4 sm:mt-6">
            {/* List Header - Desktop Only */}
            <div className="hidden lg:grid grid-cols-12 gap-4 px-4 py-2 text-xs font-medium text-muted-foreground border-b">
              <div className="col-span-6">Documentation Type</div>
              <div className="col-span-2">Complexity</div>
              <div className="col-span-2">Time</div>
              <div className="col-span-2 text-right">Requirements</div>
            </div>

            <ScrollArea className="h-[400px] sm:h-[500px] lg:h-[600px]">
              <div className="space-y-2 pr-2 sm:pr-4">
                {filteredTypes
                  .filter((type) => type.category === category)
                  .map(renderDocumentListItem)}
              </div>
            </ScrollArea>
          </TabsContent>
        ))}
      </Tabs>

      {/* Selection Summary */}
      {selectedCount > 0 && (
        <Card>
          <CardHeader className="pb-3 sm:pb-6">
            <CardTitle className="text-sm sm:text-base flex items-center gap-2">
              <Zap className="w-4 h-4" />
              Selected Documents ({selectedCount})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {Object.entries(selectedTypes)
                .filter(([_, selected]) => selected)
                .map(([typeId]) => {
                  const type = DOCUMENT_TYPES[typeId];
                  return (
                    <Badge
                      key={typeId}
                      variant="default"
                      className="cursor-pointer text-xs sm:text-sm flex items-center gap-1"
                      onClick={() => handleTypeToggle(typeId)}
                    >
                      <span className="hidden xs:inline">{type.icon} </span>
                      <span className="truncate max-w-[120px] sm:max-w-none">
                        {type.name}
                      </span>
                      <span className="ml-1">×</span>
                    </Badge>
                  );
                })}
            </div>
            <div className="mt-3 text-xs sm:text-sm text-muted-foreground">
              Estimated total generation time:{' '}
              <span className="font-medium">
                {Object.entries(selectedTypes)
                  .filter(([_, selected]) => selected)
                  .reduce((total, [typeId]) => {
                    const type = DOCUMENT_TYPES[typeId];
                    const timeRange = type.estimatedTime.match(/(\d+)-?(\d+)?/);
                    if (timeRange) {
                      const avgTime = timeRange[2]
                        ? (parseInt(timeRange[1]) + parseInt(timeRange[2])) / 2
                        : parseInt(timeRange[1]);
                      return total + avgTime;
                    }
                    return total;
                  }, 0)
                  .toFixed(0)}{' '}
                minutes
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
