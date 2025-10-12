// Enterprise-level prompt templates for comprehensive documentation generation
import { composeDocumentationPrompt, DocumentationDocType } from './prompts';

// === ENTERPRISE DOCUMENTATION PROMPTS ===

export function buildAPIDocumentationPrompt(repoName: string, context: string) {
  const instruction = `Generate comprehensive API documentation following OpenAPI 3.0 standards. Include:

## Structure Required:
1. **API Overview** - Purpose, base URL, versioning strategy
2. **Authentication** - Auth methods, security schemes, token management
3. **Endpoints** - Organized by logical groups/tags
4. **Request/Response Examples** - Real JSON examples with proper formatting
5. **Error Handling** - Standard error codes, error response format
6. **Rate Limiting** - Rate limit policies and headers
7. **Pagination** - Pagination patterns used
8. **Webhooks** - If applicable, webhook endpoints and payloads

## For Each Endpoint:
- **Method & Path** - HTTP method and URL path with parameters
- **Description** - Clear purpose and business logic
- **Parameters** - Path, query, header, and body parameters with types
- **Request Body** - JSON schema and examples
- **Responses** - All possible HTTP status codes with schemas
- **Authentication** - Required permissions or scopes
- **Examples** - Complete request/response examples

Use markdown tables, code blocks, and proper formatting. Be enterprise-grade comprehensive.`;

  return composeDocumentationPrompt(
    instruction,
    repoName,
    context,
    'api-documentation'
  );
}

export function buildCodeReferencePrompt(repoName: string, context: string) {
  const instruction = `Generate comprehensive code reference documentation. Include:

## Structure Required:
1. **Architecture Overview** - High-level code organization
2. **Modules & Packages** - Directory structure and module purposes
3. **Core Classes** - Main classes with inheritance hierarchy
4. **Key Functions** - Important functions with signatures
5. **Interfaces & Types** - TypeScript interfaces and type definitions
6. **Constants & Enums** - Configuration constants and enumerations
7. **Utilities** - Helper functions and utility modules
8. **Design Patterns** - Patterns used throughout the codebase

## For Each Code Element:
- **Signature** - Complete function/class signature with types
- **Purpose** - What it does and why it exists
- **Parameters** - All parameters with types and descriptions
- **Return Value** - Return type and description
- **Usage Examples** - Code examples showing proper usage
- **Dependencies** - What it depends on and what depends on it
- **Side Effects** - Any side effects or state changes
- **Error Conditions** - When and how it can fail

Format with proper code blocks, tables, and cross-references. Make it searchable and navigable.`;

  return composeDocumentationPrompt(
    instruction,
    repoName,
    context,
    'code-reference'
  );
}

export function buildArchitectureGuidePrompt(
  repoName: string,
  context: string
) {
  const instruction = `Generate a comprehensive architecture guide following enterprise standards. Include:

## Required Sections:
1. **Executive Summary** - High-level architecture overview
2. **System Context** - External dependencies and integrations
3. **Architecture Principles** - Design principles and constraints
4. **Logical Architecture** - Layers, modules, and their relationships
5. **Physical Architecture** - Deployment topology and infrastructure
6. **Data Architecture** - Data flow, storage, and persistence strategy
7. **Security Architecture** - Security controls and threat model
8. **Integration Architecture** - APIs, messaging, and communication patterns
9. **Scalability & Performance** - Performance characteristics and scaling strategy
10. **Quality Attributes** - Availability, reliability, maintainability

## Diagrams Required:
- System Context Diagram
- Container Diagram
- Component Diagram
- Data Flow Diagram
- Deployment Diagram

## For Each Component:
- **Purpose** - What it does and why it exists
- **Responsibilities** - Key responsibilities and boundaries
- **Interfaces** - How it communicates with other components
- **Dependencies** - What it depends on
- **Quality Attributes** - Performance, security, scalability characteristics
- **Implementation Notes** - Key implementation decisions

Use Mermaid diagram syntax for technical diagrams. Follow C4 model conventions.`;

  return composeDocumentationPrompt(
    instruction,
    repoName,
    context,
    'architecture-guide'
  );
}

export function buildSecurityGuidePrompt(repoName: string, context: string) {
  const instruction = `Generate enterprise-grade security documentation. Include:

## Security Framework:
1. **Security Overview** - Security posture and threat landscape
2. **Authentication & Authorization** - Identity management and access controls
3. **Data Protection** - Encryption, data classification, and privacy
4. **Network Security** - Network controls and communication security
5. **Application Security** - Secure coding practices and vulnerability management
6. **Infrastructure Security** - Server hardening and cloud security
7. **Monitoring & Incident Response** - Security monitoring and response procedures
8. **Compliance** - Regulatory compliance and audit requirements

## Security Controls:
- **Preventive Controls** - Controls that prevent security incidents
- **Detective Controls** - Controls that detect security events
- **Corrective Controls** - Controls that respond to security incidents
- **Compensating Controls** - Alternative controls when primary controls aren't feasible

## Implementation Details:
- **Security Headers** - HTTP security headers configuration
- **Input Validation** - Data validation and sanitization
- **Output Encoding** - Preventing injection attacks
- **Session Management** - Secure session handling
- **Cryptography** - Encryption algorithms and key management
- **Security Testing** - Security testing procedures and tools

Include OWASP Top 10 mapping and security testing checklist.`;

  return composeDocumentationPrompt(
    instruction,
    repoName,
    context,
    'security-guide'
  );
}

export function buildTestingGuidePrompt(repoName: string, context: string) {
  const instruction = `Generate comprehensive testing documentation. Include:

## Testing Strategy:
1. **Testing Philosophy** - Testing principles and approach
2. **Test Pyramid** - Unit, integration, and E2E testing strategy
3. **Test Environment** - Test environment setup and management
4. **Test Data Management** - Test data strategy and data creation
5. **Continuous Testing** - CI/CD integration and automated testing
6. **Performance Testing** - Load testing and performance benchmarks
7. **Security Testing** - Security testing procedures and tools
8. **Quality Metrics** - Coverage metrics and quality gates

## Test Types:
- **Unit Tests** - Testing individual components in isolation
- **Integration Tests** - Testing component interactions
- **Contract Tests** - API contract testing with providers/consumers
- **End-to-End Tests** - Complete user journey testing
- **Visual Regression Tests** - UI appearance and layout testing
- **Accessibility Tests** - WCAG compliance and accessibility testing
- **Performance Tests** - Load, stress, and scalability testing
- **Security Tests** - Vulnerability and penetration testing

## Implementation:
- **Test Framework Setup** - Testing tools and configuration
- **Test Patterns** - Common testing patterns and best practices
- **Mocking & Stubbing** - Test doubles and mock strategies
- **Test Utilities** - Helper functions and test utilities
- **Coverage Reports** - Coverage measurement and reporting
- **Test Maintenance** - Keeping tests reliable and maintainable

Include code examples, test case templates, and quality checklists.`;

  return composeDocumentationPrompt(
    instruction,
    repoName,
    context,
    'testing-guide'
  );
}

export function buildDeploymentGuidePrompt(repoName: string, context: string) {
  const instruction = `Generate enterprise deployment and operations documentation. Include:

## Deployment Strategy:
1. **Deployment Overview** - Deployment philosophy and strategy
2. **Environment Management** - Dev, staging, and production environments
3. **CI/CD Pipeline** - Continuous integration and deployment process
4. **Infrastructure as Code** - Infrastructure automation and provisioning
5. **Configuration Management** - Environment-specific configuration
6. **Release Management** - Release planning and rollback procedures
7. **Monitoring & Observability** - Application and infrastructure monitoring
8. **Disaster Recovery** - Backup and disaster recovery procedures

## Infrastructure:
- **Cloud Architecture** - Cloud provider and services used
- **Container Strategy** - Containerization and orchestration
- **Load Balancing** - Traffic distribution and failover
- **Database Management** - Database deployment and maintenance
- **Caching Strategy** - Caching layers and invalidation
- **CDN Configuration** - Content delivery network setup
- **SSL/TLS Management** - Certificate management and renewal
- **DNS Management** - Domain name system configuration

## Operations:
- **Health Checks** - Application and service health monitoring
- **Log Management** - Centralized logging and log analysis
- **Performance Monitoring** - APM tools and performance metrics
- **Alerting** - Alert configuration and escalation procedures
- **Capacity Planning** - Resource planning and scaling procedures
- **Security Operations** - Security monitoring and incident response
- **Maintenance Windows** - Planned maintenance procedures
- **Troubleshooting** - Common issues and resolution procedures

Include runbooks, deployment checklists, and operational procedures.`;

  return composeDocumentationPrompt(
    instruction,
    repoName,
    context,
    'deployment-guide'
  );
}

export function buildUserManualPrompt(repoName: string, context: string) {
  const instruction = `Generate comprehensive user documentation. Include:

## User Experience:
1. **Getting Started** - Quick start guide and first-time setup
2. **User Interface** - UI overview and navigation guide
3. **Core Features** - Main functionality and use cases
4. **Advanced Features** - Power user features and customization
5. **Workflows** - Common user workflows and processes
6. **Integrations** - Third-party integrations and extensions
7. **Troubleshooting** - Common issues and self-help solutions
8. **FAQ** - Frequently asked questions and answers

## Feature Documentation:
- **Feature Overview** - What the feature does and why to use it
- **Prerequisites** - Requirements and setup needed
- **Step-by-Step Guide** - Detailed instructions with screenshots
- **Configuration Options** - Available settings and customization
- **Tips & Best Practices** - Optimization tips and common patterns
- **Limitations** - Known limitations and workarounds
- **Related Features** - Connected functionality and cross-references

## User Support:
- **Account Management** - User account and profile management
- **Permissions & Roles** - User roles and permission system
- **Data Management** - Data import, export, and backup
- **Keyboard Shortcuts** - Productivity shortcuts and hotkeys
- **Mobile Usage** - Mobile app or responsive web usage
- **Accessibility** - Accessibility features and support
- **Contact Support** - How to get help and report issues

Use clear language, numbered steps, and visual aids where helpful.`;

  return composeDocumentationPrompt(
    instruction,
    repoName,
    context,
    'user-manual'
  );
}

export function buildDeveloperGuidePrompt(repoName: string, context: string) {
  const instruction = `Generate comprehensive developer onboarding and contribution guide. Include:

## Development Environment:
1. **Prerequisites** - Required tools, languages, and dependencies
2. **Environment Setup** - Step-by-step development environment setup
3. **Project Structure** - Codebase organization and file structure
4. **Development Workflow** - Git workflow, branching strategy, and code review
5. **Coding Standards** - Code style, conventions, and best practices
6. **Testing Requirements** - Testing standards and coverage requirements
7. **Documentation Standards** - Documentation requirements and templates
8. **Release Process** - How to contribute to releases and versioning

## Getting Started:
- **First-Time Setup** - Complete setup from scratch
- **IDE Configuration** - Recommended IDE settings and extensions
- **Database Setup** - Local database configuration and seeding
- **Service Dependencies** - External services and mock setup
- **Environment Variables** - Required configuration and secrets
- **Build Process** - How to build and run the application
- **Debugging** - Debugging tools and techniques
- **Hot Reloading** - Development server and auto-refresh setup

## Contributing:
- **Issue Reporting** - How to report bugs and request features
- **Pull Request Process** - PR creation, review, and merge process
- **Code Review Guidelines** - What reviewers look for and expect
- **Testing Contributions** - How to test changes and additions
- **Documentation Updates** - When and how to update documentation
- **Breaking Changes** - How to handle breaking changes
- **Community Guidelines** - Code of conduct and communication

Include setup scripts, configuration examples, and troubleshooting guides.`;

  return composeDocumentationPrompt(
    instruction,
    repoName,
    context,
    'developer-guide'
  );
}

export function buildTroubleshootingPrompt(repoName: string, context: string) {
  const instruction = `Generate comprehensive troubleshooting and diagnostic documentation. Include:

## Problem Resolution Framework:
1. **Common Issues** - Most frequent problems and quick solutions
2. **Diagnostic Procedures** - How to identify and isolate problems
3. **Error Messages** - Error code catalog with explanations and solutions
4. **Performance Issues** - Performance troubleshooting and optimization
5. **Configuration Problems** - Common configuration mistakes and fixes
6. **Environment Issues** - Environment-specific problems and solutions
7. **Integration Failures** - Third-party integration troubleshooting
8. **Recovery Procedures** - How to recover from failures and outages

## Diagnostic Tools:
- **Log Analysis** - How to read and analyze application logs
- **Health Checks** - System health indicators and monitoring
- **Performance Metrics** - Key performance indicators and benchmarks
- **Network Diagnostics** - Network connectivity and latency issues
- **Database Diagnostics** - Database performance and connection issues
- **Cache Diagnostics** - Cache hit rates and invalidation issues
- **Security Diagnostics** - Authentication and authorization problems
- **Resource Monitoring** - CPU, memory, and disk usage analysis

## Resolution Procedures:
- **Problem Classification** - How to categorize and prioritize issues
- **Escalation Procedures** - When and how to escalate issues
- **Rollback Procedures** - How to safely rollback problematic changes
- **Data Recovery** - Backup restoration and data recovery procedures
- **Communication Templates** - Incident communication and status updates
- **Post-Incident Analysis** - Root cause analysis and prevention measures

Include decision trees, checklists, and contact information for support.`;

  return composeDocumentationPrompt(
    instruction,
    repoName,
    context,
    'troubleshooting'
  );
}

export function buildPerformanceGuidePrompt(repoName: string, context: string) {
  const instruction = `Generate comprehensive performance optimization documentation. Include:

## Performance Framework:
1. **Performance Principles** - Performance philosophy and objectives
2. **Performance Metrics** - Key performance indicators and benchmarks
3. **Monitoring Strategy** - Performance monitoring tools and procedures
4. **Optimization Techniques** - Code-level and system-level optimizations
5. **Caching Strategy** - Multi-level caching and invalidation strategies
6. **Database Optimization** - Query optimization and indexing strategies
7. **Frontend Performance** - Client-side optimization and best practices
8. **Scalability Patterns** - Horizontal and vertical scaling approaches

## Performance Analysis:
- **Profiling Tools** - CPU, memory, and I/O profiling
- **Bottleneck Identification** - How to identify performance bottlenecks
- **Load Testing** - Performance testing procedures and tools
- **Stress Testing** - System limits and breaking point analysis
- **Capacity Planning** - Resource planning and growth projections
- **Performance Regression** - Detecting and preventing performance degradation
- **Real-Time Monitoring** - Live performance monitoring and alerting
- **User Experience Metrics** - Core web vitals and user-perceived performance

## Optimization Strategies:
- **Code Optimization** - Algorithm efficiency and code-level improvements
- **Database Tuning** - Query optimization, indexing, and connection pooling
- **Caching Layers** - Application, database, and CDN caching
- **Asset Optimization** - Image, CSS, and JavaScript optimization
- **Network Optimization** - Compression, minification, and CDN usage
- **Memory Management** - Memory usage optimization and garbage collection
- **Concurrency Patterns** - Async/await, worker threads, and parallelization
- **Infrastructure Scaling** - Auto-scaling and load balancing strategies

Include performance budgets, optimization checklists, and benchmark data.`;

  return composeDocumentationPrompt(
    instruction,
    repoName,
    context,
    'performance-guide'
  );
}

export function buildMigrationGuidePrompt(repoName: string, context: string) {
  const instruction = `Generate comprehensive migration and upgrade documentation. Include:

## Migration Strategy:
1. **Migration Overview** - Purpose, scope, and migration approach
2. **Pre-Migration Planning** - Assessment, planning, and risk analysis
3. **Migration Process** - Step-by-step migration procedures
4. **Data Migration** - Data transformation and migration strategies
5. **Application Migration** - Code changes and compatibility updates
6. **Testing & Validation** - Migration testing and validation procedures
7. **Rollback Planning** - Rollback procedures and contingency plans
8. **Post-Migration** - Post-migration cleanup and optimization

## Technical Details:
- **Version Compatibility** - Compatibility matrix and requirements
- **Breaking Changes** - API changes and deprecated features
- **Database Changes** - Schema changes and data transformations
- **Configuration Updates** - Configuration file and environment changes
- **Dependency Updates** - Library and framework version updates
- **Security Updates** - Security improvements and new requirements
- **Performance Impact** - Performance implications and optimizations
- **Feature Changes** - New features and removed functionality

## Migration Execution:
- **Pre-Migration Checklist** - Everything to verify before starting
- **Migration Steps** - Detailed step-by-step procedures
- **Validation Tests** - How to verify migration success
- **Troubleshooting** - Common migration issues and solutions
- **Timeline Planning** - Recommended timeline and milestone planning
- **Resource Requirements** - Hardware, software, and personnel needs
- **Communication Plan** - Stakeholder communication and status updates
- **Training Requirements** - User training and documentation updates

Include migration scripts, checklists, and emergency procedures.`;

  return composeDocumentationPrompt(
    instruction,
    repoName,
    context,
    'migration-guide'
  );
}
