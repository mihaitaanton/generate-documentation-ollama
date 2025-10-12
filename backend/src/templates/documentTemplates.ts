// Enterprise documentation templates with automatic TOC generation and best practices
export interface DocumentTemplate {
  id: string;
  name: string;
  sections: TemplateSection[];
  toc: boolean;
  metadata: {
    author: string;
    version: string;
    lastUpdated: string;
    template: string;
  };
  styling: {
    theme: 'modern' | 'enterprise' | 'minimal';
    codeBlocks: boolean;
    diagrams: boolean;
    tables: boolean;
  };
}

export interface TemplateSection {
  id: string;
  title: string;
  level: number; // 1-6 for h1-h6
  content: string;
  subsections?: TemplateSection[];
  required: boolean;
  placeholder?: string;
}

export const ENTERPRISE_TEMPLATES: Record<string, DocumentTemplate> = {
  'api-documentation': {
    id: 'api-documentation',
    name: 'Enterprise API Documentation',
    toc: true,
    metadata: {
      author: 'SmartDocs AI',
      version: '1.0',
      lastUpdated: new Date().toISOString(),
      template: 'enterprise-api',
    },
    styling: {
      theme: 'enterprise',
      codeBlocks: true,
      diagrams: true,
      tables: true,
    },
    sections: [
      {
        id: 'overview',
        title: 'API Overview',
        level: 1,
        content: `# {{PROJECT_NAME}} API Documentation

## Overview

{{PROJECT_DESCRIPTION}}

This document provides comprehensive documentation for the {{PROJECT_NAME}} RESTful API. The API follows OpenAPI 3.0 specifications and provides programmatic access to all system functionality.

### Base URL
\`\`\`
{{BASE_URL}}
\`\`\`

### API Version
Current Version: **{{API_VERSION}}**

### Response Format
All responses are returned in JSON format with consistent structure:

\`\`\`json
{
  "success": boolean,
  "data": object | array,
  "error": string | null,
  "metadata": {
    "timestamp": "ISO 8601 datetime",
    "version": "API version",
    "requestId": "unique request identifier"
  }
}
\`\`\``,
        required: true,
      },
      {
        id: 'authentication',
        title: 'Authentication & Authorization',
        level: 1,
        content: `# Authentication & Authorization

## Authentication Methods

### JWT Bearer Token
The API uses JWT (JSON Web Token) for authentication. Include the token in the Authorization header:

\`\`\`http
Authorization: Bearer <your_jwt_token>
\`\`\`

### API Key Authentication
For server-to-server communication, use API key authentication:

\`\`\`http
X-API-Key: <your_api_key>
\`\`\`

## Authorization Scopes

| Scope | Description | Endpoints |
|-------|-------------|-----------|
| \`read\` | Read-only access | GET endpoints |
| \`write\` | Create and update resources | POST, PUT endpoints |
| \`delete\` | Delete resources | DELETE endpoints |
| \`admin\` | Administrative access | All endpoints |

## Security Headers

### Required Headers
- \`Authorization\`: Authentication token
- \`Content-Type\`: \`application/json\` for request body
- \`Accept\`: \`application/json\` for response format

### Security Headers
- \`X-Request-ID\`: Unique request identifier for tracking
- \`X-API-Version\`: API version for compatibility`,
        required: true,
      },
      {
        id: 'endpoints',
        title: 'API Endpoints',
        level: 1,
        content: `# API Endpoints

## Endpoint Categories

{{ENDPOINT_CATEGORIES}}

## Error Handling

### HTTP Status Codes

| Status Code | Description | Example |
|-------------|-------------|---------|
| 200 | Success | Request processed successfully |
| 201 | Created | Resource created successfully |
| 400 | Bad Request | Invalid request parameters |
| 401 | Unauthorized | Invalid or missing authentication |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource not found |
| 422 | Unprocessable Entity | Validation errors |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Server error |

### Error Response Format

\`\`\`json
{
  "success": false,
  "error": "Detailed error message",
  "code": "ERROR_CODE",
  "details": {
    "field": "Specific field error",
    "validation": ["List of validation errors"]
  },
  "metadata": {
    "timestamp": "2024-01-01T00:00:00Z",
    "requestId": "req-12345"
  }
}
\`\`\``,
        required: true,
      },
      {
        id: 'rate-limiting',
        title: 'Rate Limiting',
        level: 1,
        content: `# Rate Limiting

## Rate Limits

| Tier | Requests per Hour | Requests per Minute |
|------|-------------------|---------------------|
| Free | 1,000 | 100 |
| Pro | 10,000 | 500 |
| Enterprise | 100,000 | 2,000 |

## Rate Limit Headers

Response headers indicate current rate limit status:

\`\`\`http
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1640995200
X-RateLimit-Window: 3600
\`\`\`

## Rate Limit Exceeded

When rate limit is exceeded, the API returns HTTP 429:

\`\`\`json
{
  "success": false,
  "error": "Rate limit exceeded",
  "code": "RATE_LIMIT_EXCEEDED",
  "metadata": {
    "retryAfter": 3600,
    "limit": 1000,
    "window": 3600
  }
}
\`\`\``,
        required: true,
      },
      {
        id: 'pagination',
        title: 'Pagination',
        level: 1,
        content: `# Pagination

## Pagination Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| \`page\` | integer | 1 | Page number (1-based) |
| \`limit\` | integer | 20 | Items per page (max 100) |
| \`sort\` | string | id | Sort field |
| \`order\` | string | asc | Sort order (asc/desc) |

## Pagination Response

\`\`\`json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "pages": 5,
    "hasNext": true,
    "hasPrev": false
  },
  "links": {
    "first": "/api/resource?page=1&limit=20",
    "last": "/api/resource?page=5&limit=20",
    "next": "/api/resource?page=2&limit=20",
    "prev": null
  }
}
\`\`\``,
        required: true,
      },
      {
        id: 'webhooks',
        title: 'Webhooks',
        level: 1,
        content: `# Webhooks

## Webhook Events

{{WEBHOOK_EVENTS}}

## Webhook Configuration

### Webhook URL Requirements
- Must use HTTPS
- Must respond with 2xx status code
- Must respond within 30 seconds

### Webhook Headers

\`\`\`http
Content-Type: application/json
X-Webhook-Event: event.type
X-Webhook-ID: unique-webhook-id
X-Webhook-Signature: sha256=signature
User-Agent: {{PROJECT_NAME}}-Webhooks/1.0
\`\`\`

### Signature Verification

\`\`\`javascript
const crypto = require('crypto');

function verifyWebhook(payload, signature, secret) {
  const hmac = crypto.createHmac('sha256', secret);
  const digest = 'sha256=' + hmac.update(payload).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(digest));
}
\`\`\``,
        required: false,
      },
    ],
  },

  'architecture-guide': {
    id: 'architecture-guide',
    name: 'Enterprise Architecture Guide',
    toc: true,
    metadata: {
      author: 'SmartDocs AI',
      version: '1.0',
      lastUpdated: new Date().toISOString(),
      template: 'enterprise-architecture',
    },
    styling: {
      theme: 'enterprise',
      codeBlocks: true,
      diagrams: true,
      tables: true,
    },
    sections: [
      {
        id: 'executive-summary',
        title: 'Executive Summary',
        level: 1,
        content: `# {{PROJECT_NAME}} Architecture Guide

## Executive Summary

{{PROJECT_DESCRIPTION}}

This document provides a comprehensive overview of the {{PROJECT_NAME}} system architecture, following the C4 model for visualizing software architecture.

### System Purpose
{{SYSTEM_PURPOSE}}

### Key Quality Attributes
- **Scalability**: {{SCALABILITY_NOTES}}
- **Reliability**: {{RELIABILITY_NOTES}}
- **Performance**: {{PERFORMANCE_NOTES}}
- **Security**: {{SECURITY_NOTES}}
- **Maintainability**: {{MAINTAINABILITY_NOTES}}

### Technology Stack
{{TECHNOLOGY_STACK}}`,
        required: true,
      },
      {
        id: 'system-context',
        title: 'System Context',
        level: 1,
        content: `# System Context

## System Overview

The following diagram shows {{PROJECT_NAME}} in context with external systems and users:

\`\`\`mermaid
C4Context
    title System Context Diagram for {{PROJECT_NAME}}
    
    Person(user, "User", "Application user")
    Person(admin, "Administrator", "System administrator")
    
    System(app, "{{PROJECT_NAME}}", "Core application system")
    
    System_Ext(auth, "Authentication Service", "External authentication provider")
    System_Ext(payment, "Payment Gateway", "External payment processing")
    System_Ext(notification, "Notification Service", "Email/SMS notifications")
    
    Rel(user, app, "Uses", "HTTPS")
    Rel(admin, app, "Administers", "HTTPS")
    Rel(app, auth, "Authenticates", "OAuth 2.0")
    Rel(app, payment, "Processes payments", "REST API")
    Rel(app, notification, "Sends notifications", "REST API")
\`\`\`

## External Dependencies

| System | Purpose | Protocol | SLA |
|--------|---------|----------|-----|
| {{EXTERNAL_SYSTEMS}} | | | |

## User Types

### Primary Users
- **{{USER_TYPE_1}}**: {{USER_DESCRIPTION_1}}
- **{{USER_TYPE_2}}**: {{USER_DESCRIPTION_2}}

### System Administrators
- **{{ADMIN_TYPE_1}}**: {{ADMIN_DESCRIPTION_1}}`,
        required: true,
      },
      {
        id: 'container-architecture',
        title: 'Container Architecture',
        level: 1,
        content: `# Container Architecture

## Container Diagram

\`\`\`mermaid
C4Container
    title Container Diagram for {{PROJECT_NAME}}
    
    Person(user, "User")
    
    Container_Boundary(c1, "{{PROJECT_NAME}}") {
        Container(web, "Web Application", "React/Next.js", "User interface")
        Container(api, "API Application", "Node.js/Express", "REST API")
        Container(worker, "Background Workers", "Node.js", "Async processing")
        ContainerDb(db, "Database", "PostgreSQL", "Data storage")
        ContainerDb(cache, "Cache", "Redis", "Session & cache storage")
        Container(files, "File Storage", "AWS S3", "File storage")
    }
    
    Rel(user, web, "Uses", "HTTPS")
    Rel(web, api, "Makes API calls", "HTTPS/REST")
    Rel(api, db, "Reads/writes", "TCP/SQL")
    Rel(api, cache, "Reads/writes", "TCP")
    Rel(api, files, "Stores/retrieves", "HTTPS")
    Rel(worker, db, "Reads/writes", "TCP/SQL")
    Rel(worker, cache, "Uses", "TCP")
\`\`\`

## Container Responsibilities

### Web Application
- **Technology**: {{WEB_TECH}}
- **Purpose**: User interface and client-side logic
- **Key Features**: {{WEB_FEATURES}}

### API Application
- **Technology**: {{API_TECH}}
- **Purpose**: Business logic and data access
- **Key Features**: {{API_FEATURES}}

### Background Workers
- **Technology**: {{WORKER_TECH}}
- **Purpose**: Asynchronous processing
- **Key Features**: {{WORKER_FEATURES}}

### Database
- **Technology**: {{DB_TECH}}
- **Purpose**: Persistent data storage
- **Key Features**: {{DB_FEATURES}}`,
        required: true,
      },
      {
        id: 'component-architecture',
        title: 'Component Architecture',
        level: 1,
        content: `# Component Architecture

## API Application Components

\`\`\`mermaid
C4Component
    title Component Diagram - API Application
    
    Container(web, "Web Application", "React")
    
    Container_Boundary(api, "API Application") {
        Component(controller, "Controllers", "Express Routes", "HTTP request handling")
        Component(service, "Business Services", "Service Layer", "Business logic")
        Component(repository, "Repositories", "Data Access", "Database abstraction")
        Component(middleware, "Middleware", "Express Middleware", "Cross-cutting concerns")
        Component(validation, "Validation", "Joi/Zod", "Input validation")
        Component(auth, "Authentication", "JWT/Passport", "Authentication logic")
    }
    
    ContainerDb(db, "Database", "PostgreSQL")
    
    Rel(web, controller, "Makes API calls", "HTTPS")
    Rel(controller, middleware, "Uses")
    Rel(controller, validation, "Validates input")
    Rel(controller, auth, "Authenticates")
    Rel(controller, service, "Calls")
    Rel(service, repository, "Uses")
    Rel(repository, db, "Queries")
\`\`\`

## Component Details

{{COMPONENT_DETAILS}}`,
        required: true,
      },
      {
        id: 'data-architecture',
        title: 'Data Architecture',
        level: 1,
        content: `# Data Architecture

## Data Flow

\`\`\`mermaid
flowchart TD
    A[User Request] --> B[API Gateway]
    B --> C[Authentication]
    C --> D[Input Validation]
    D --> E[Business Logic]
    E --> F[Data Access Layer]
    F --> G[Database]
    
    G --> H[Cache Layer]
    H --> I[Response Formatting]
    I --> J[User Response]
    
    E --> K[Background Jobs]
    K --> L[External Services]
\`\`\`

## Database Schema

### Core Entities
{{DATABASE_ENTITIES}}

### Relationships
{{DATABASE_RELATIONSHIPS}}

## Data Storage Strategy

### Primary Database
- **Technology**: {{PRIMARY_DB}}
- **Use Cases**: {{PRIMARY_DB_USAGE}}
- **Backup Strategy**: {{BACKUP_STRATEGY}}

### Caching Layer
- **Technology**: {{CACHE_TECH}}
- **Use Cases**: {{CACHE_USAGE}}
- **TTL Strategy**: {{CACHE_TTL}}

### File Storage
- **Technology**: {{FILE_STORAGE}}
- **Use Cases**: {{FILE_USAGE}}
- **CDN Strategy**: {{CDN_STRATEGY}}`,
        required: true,
      },
      {
        id: 'deployment-architecture',
        title: 'Deployment Architecture',
        level: 1,
        content: `# Deployment Architecture

## Deployment Diagram

\`\`\`mermaid
C4Deployment
    title Deployment Diagram for {{PROJECT_NAME}}
    
    Deployment_Node(cdn, "CDN", "CloudFlare") {
        Container(static, "Static Assets")
    }
    
    Deployment_Node(lb, "Load Balancer", "AWS ALB") {
        Container(proxy, "Reverse Proxy")
    }
    
    Deployment_Node(web_cluster, "Web Tier", "AWS ECS") {
        Container(web1, "Web App 1")
        Container(web2, "Web App 2")
    }
    
    Deployment_Node(app_cluster, "Application Tier", "AWS ECS") {
        Container(api1, "API App 1")
        Container(api2, "API App 2")
        Container(worker1, "Worker 1")
    }
    
    Deployment_Node(data_tier, "Data Tier", "AWS RDS") {
        ContainerDb(primary_db, "Primary Database")
        ContainerDb(replica_db, "Read Replica")
        ContainerDb(cache_cluster, "Redis Cluster")
    }
    
    Rel(cdn, lb, "Routes traffic")
    Rel(lb, web_cluster, "Load balances")
    Rel(web_cluster, app_cluster, "API calls")
    Rel(app_cluster, data_tier, "Data access")
\`\`\`

## Infrastructure Components

### Production Environment
{{PRODUCTION_INFRASTRUCTURE}}

### Staging Environment
{{STAGING_INFRASTRUCTURE}}

### Development Environment
{{DEVELOPMENT_INFRASTRUCTURE}}

## Scaling Strategy

### Horizontal Scaling
{{HORIZONTAL_SCALING}}

### Vertical Scaling
{{VERTICAL_SCALING}}

### Auto-scaling Policies
{{AUTOSCALING_POLICIES}}`,
        required: true,
      },
    ],
  },

  'security-guide': {
    id: 'security-guide',
    name: 'Enterprise Security Guide',
    toc: true,
    metadata: {
      author: 'SmartDocs AI',
      version: '1.0',
      lastUpdated: new Date().toISOString(),
      template: 'enterprise-security',
    },
    styling: {
      theme: 'enterprise',
      codeBlocks: true,
      diagrams: false,
      tables: true,
    },
    sections: [
      {
        id: 'security-overview',
        title: 'Security Overview',
        level: 1,
        content: `# {{PROJECT_NAME}} Security Guide

## Security Posture

{{PROJECT_NAME}} implements a comprehensive security strategy following industry best practices and compliance requirements.

### Security Principles
- **Defense in Depth**: Multiple layers of security controls
- **Least Privilege**: Minimal access rights for users and systems
- **Zero Trust**: Never trust, always verify
- **Security by Design**: Security integrated into development lifecycle

### Compliance Standards
- **OWASP Top 10**: Addresses all OWASP security risks
- **GDPR**: Data protection and privacy compliance
- **SOC 2 Type II**: Security, availability, and confidentiality
- **ISO 27001**: Information security management

### Threat Landscape
{{THREAT_ASSESSMENT}}`,
        required: true,
      },
      {
        id: 'authentication-authorization',
        title: 'Authentication & Authorization',
        level: 1,
        content: `# Authentication & Authorization

## Authentication Mechanisms

### Multi-Factor Authentication (MFA)
- **Primary Factor**: Username/password or email/password
- **Secondary Factor**: TOTP, SMS, or hardware tokens
- **Recovery Options**: Backup codes and account recovery

### Single Sign-On (SSO)
- **Protocols**: SAML 2.0, OAuth 2.0, OpenID Connect
- **Providers**: Active Directory, Google Workspace, Okta
- **Implementation**: {{SSO_IMPLEMENTATION}}

### API Authentication
- **JWT Tokens**: Stateless authentication for APIs
- **API Keys**: Server-to-server authentication
- **OAuth 2.0**: Third-party application access

## Authorization Model

### Role-Based Access Control (RBAC)

| Role | Permissions | Scope |
|------|-------------|-------|
| {{ROLES_TABLE}} | | |

### Permission Matrix

| Resource | Create | Read | Update | Delete | Admin |
|----------|--------|------|--------|--------|-------|
| {{PERMISSIONS_MATRIX}} | | | | | |

## Session Management

### Session Security
- **Session Timeout**: {{SESSION_TIMEOUT}}
- **Concurrent Sessions**: {{CONCURRENT_SESSIONS}}
- **Session Storage**: {{SESSION_STORAGE}}
- **CSRF Protection**: {{CSRF_PROTECTION}}

### Token Management
- **Access Token Expiry**: {{ACCESS_TOKEN_EXPIRY}}
- **Refresh Token Expiry**: {{REFRESH_TOKEN_EXPIRY}}
- **Token Rotation**: {{TOKEN_ROTATION}}
- **Token Revocation**: {{TOKEN_REVOCATION}}`,
        required: true,
      },
      {
        id: 'data-protection',
        title: 'Data Protection',
        level: 1,
        content: `# Data Protection

## Data Classification

### Data Categories

| Category | Sensitivity | Encryption | Access Controls |
|----------|-------------|------------|-----------------|
| Public | Low | Optional | Open access |
| Internal | Medium | In transit | Authenticated users |
| Confidential | High | At rest & transit | Authorized users |
| Restricted | Critical | End-to-end | Privileged users |

## Encryption

### Encryption at Rest
- **Database**: {{DATABASE_ENCRYPTION}}
- **File Storage**: {{FILE_ENCRYPTION}}
- **Backups**: {{BACKUP_ENCRYPTION}}
- **Key Management**: {{KEY_MANAGEMENT}}

### Encryption in Transit
- **HTTPS/TLS**: {{TLS_VERSION}} with {{TLS_CIPHER_SUITES}}
- **API Calls**: TLS 1.3 minimum
- **Internal Communication**: {{INTERNAL_ENCRYPTION}}
- **Database Connections**: {{DB_ENCRYPTION}}

### Key Management
- **Key Storage**: {{KEY_STORAGE}}
- **Key Rotation**: {{KEY_ROTATION}}
- **Key Recovery**: {{KEY_RECOVERY}}
- **HSM Usage**: {{HSM_USAGE}}

## Privacy Controls

### Personal Data Handling
- **Data Minimization**: {{DATA_MINIMIZATION}}
- **Purpose Limitation**: {{PURPOSE_LIMITATION}}
- **Retention Policies**: {{RETENTION_POLICIES}}
- **Right to Erasure**: {{ERASURE_PROCEDURES}}

### Consent Management
- **Consent Collection**: {{CONSENT_COLLECTION}}
- **Consent Withdrawal**: {{CONSENT_WITHDRAWAL}}
- **Consent Records**: {{CONSENT_RECORDS}}`,
        required: true,
      },
      {
        id: 'security-controls',
        title: 'Security Controls',
        level: 1,
        content: `# Security Controls

## Preventive Controls

### Input Validation
- **Server-side Validation**: All inputs validated server-side
- **Sanitization**: {{SANITIZATION_METHODS}}
- **Parameterized Queries**: SQL injection prevention
- **File Upload Controls**: {{FILE_UPLOAD_CONTROLS}}

### Security Headers
\`\`\`http
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: {{CSP_POLICY}}
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
\`\`\`

### Rate Limiting
- **API Rate Limits**: {{API_RATE_LIMITS}}
- **Login Attempts**: {{LOGIN_RATE_LIMITS}}
- **Password Reset**: {{PASSWORD_RESET_LIMITS}}
- **DDoS Protection**: {{DDOS_PROTECTION}}

## Detective Controls

### Security Monitoring
- **Log Collection**: {{LOG_COLLECTION}}
- **SIEM Integration**: {{SIEM_INTEGRATION}}
- **Anomaly Detection**: {{ANOMALY_DETECTION}}
- **Threat Intelligence**: {{THREAT_INTELLIGENCE}}

### Audit Logging
- **Authentication Events**: {{AUTH_LOGGING}}
- **Authorization Changes**: {{AUTHZ_LOGGING}}
- **Data Access**: {{DATA_ACCESS_LOGGING}}
- **System Changes**: {{SYSTEM_CHANGE_LOGGING}}

## Corrective Controls

### Incident Response
- **Response Team**: {{INCIDENT_TEAM}}
- **Response Procedures**: {{INCIDENT_PROCEDURES}}
- **Communication Plan**: {{INCIDENT_COMMUNICATION}}
- **Recovery Procedures**: {{INCIDENT_RECOVERY}}

### Vulnerability Management
- **Scanning Schedule**: {{VULNERABILITY_SCANNING}}
- **Patch Management**: {{PATCH_MANAGEMENT}}
- **Penetration Testing**: {{PENTESTING_SCHEDULE}}
- **Bug Bounty Program**: {{BUG_BOUNTY}}`,
        required: true,
      },
    ],
  },
};

// Template processing functions
export function processTemplate(
  templateId: string,
  context: Record<string, any>
): string {
  const template = ENTERPRISE_TEMPLATES[templateId];
  if (!template) {
    throw new Error(`Template not found: ${templateId}`);
  }

  let output = '';

  // Add table of contents if enabled
  if (template.toc) {
    output += generateTableOfContents(template.sections);
    output += '\n\n';
  }

  // Process each section
  for (const section of template.sections) {
    output += processSection(section, context);
    output += '\n\n';
  }

  // Add metadata footer
  output += generateMetadata(template.metadata);

  return output;
}

function generateTableOfContents(sections: TemplateSection[]): string {
  let toc = '## Table of Contents\n\n';

  for (const section of sections) {
    const indent = '  '.repeat(section.level - 1);
    const anchor = section.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    toc += `${indent}- [${section.title}](#${anchor})\n`;

    if (section.subsections) {
      for (const subsection of section.subsections) {
        const subIndent = '  '.repeat(subsection.level - 1);
        const subAnchor = subsection.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        toc += `${subIndent}- [${subsection.title}](#${subAnchor})\n`;
      }
    }
  }

  return toc;
}

function processSection(
  section: TemplateSection,
  context: Record<string, any>
): string {
  let content = section.content;

  // Replace placeholders with actual values
  for (const [key, value] of Object.entries(context)) {
    const placeholder = `{{${key.toUpperCase()}}}`;
    content = content.replace(
      new RegExp(placeholder, 'g'),
      String(value || `[${key} not provided]`)
    );
  }

  // Process subsections if present
  if (section.subsections) {
    for (const subsection of section.subsections) {
      content += '\n\n' + processSection(subsection, context);
    }
  }

  return content;
}

function generateMetadata(metadata: DocumentTemplate['metadata']): string {
  return `---

**Document Information**

- **Author**: ${metadata.author}
- **Version**: ${metadata.version}
- **Last Updated**: ${new Date(metadata.lastUpdated).toLocaleDateString()}
- **Template**: ${metadata.template}
- **Generated**: ${new Date().toLocaleString()}

---

*This document was automatically generated by SmartDocs AI. For questions or updates, please contact the development team.*`;
}

// Enhanced content generation with templates
export function generateDocumentWithTemplate(
  templateId: string,
  context: Record<string, any>,
  aiGeneratedContent: string
): string {
  const template = ENTERPRISE_TEMPLATES[templateId];
  if (!template) {
    // Fallback to basic AI content if template not found
    return aiGeneratedContent;
  }

  // Merge AI content with template structure
  const enhancedContext = {
    ...context,
    AI_CONTENT: aiGeneratedContent,
    PROJECT_NAME: context.projectName || 'Application',
    PROJECT_DESCRIPTION: context.projectDescription || 'This application',
    GENERATED_DATE: new Date().toLocaleDateString(),
    GENERATED_TIME: new Date().toLocaleTimeString(),
  };

  return processTemplate(templateId, enhancedContext);
}
