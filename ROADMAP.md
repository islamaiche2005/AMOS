# AMOS — Development Roadmap

## Phase 1: Foundation ✅ (Current)

**Goal**: Establish project architecture and development environment.

- [x] Monorepo setup (Turborepo + npm workspaces)
- [x] Next.js frontend skeleton with RTL Arabic support
- [x] NestJS backend skeleton with modular architecture
- [x] PostgreSQL + Prisma schema design
- [x] Docker development environment
- [x] Multi-tenant database schema
- [x] Project documentation (README, ARCHITECTURE, ROADMAP)
- [x] Environment configuration
- [x] Git-ready repository

---

## Phase 2: Core Authentication & Tenant System

**Goal**: Implement working authentication, user management, and tenant isolation.

- [ ] JWT authentication (login, register, refresh tokens)
- [ ] Password hashing with bcrypt
- [ ] User CRUD operations
- [ ] Tenant creation and management
- [ ] Tenant member invitation
- [ ] RBAC guard implementation
- [ ] Tenant middleware and context
- [ ] Login / Register UI pages
- [ ] Dashboard layout with sidebar navigation
- [ ] User profile management UI
- [ ] Tenant settings UI
- [ ] API input validation (class-validator)
- [ ] Global error handling
- [ ] Database seeding (wilayas, default plans)
- [ ] Unit tests for auth and tenant modules

---

## Phase 3: E-Commerce Core

**Goal**: Build the store, product, order, and delivery management systems.

- [ ] Store CRUD with multi-store support
- [ ] Product management with variants and categories
- [ ] Inventory tracking
- [ ] Order lifecycle management
- [ ] Order confirmation workflow
- [ ] Order tracking with status history
- [ ] Delivery company management
- [ ] Wilaya-based delivery pricing (58 wilayas)
- [ ] Custom delivery pricing rules
- [ ] Wilaya-to-delivery-company routing
- [ ] Store management UI
- [ ] Product management UI (table + forms)
- [ ] Order management UI with filters
- [ ] Order detail view with timeline
- [ ] Delivery settings UI
- [ ] Bulk operations (import/export)
- [ ] Integration tests for order workflows

---

## Phase 4: Integrations & Analytics

**Goal**: Connect external services and build analytics dashboards.

- [ ] Google Sheets integration (order sync)
- [ ] Meta / Facebook catalog integration
- [ ] External store connectors
- [ ] Webhook system
- [ ] Revenue and profit calculations
- [ ] Analytics dashboard with charts
- [ ] Order analytics and trends
- [ ] Store performance metrics
- [ ] Export reports (CSV, PDF)
- [ ] Real-time dashboard updates
- [ ] Background job processing (Redis/BullMQ)

---

## Phase 5: Advanced Features & Production

**Goal**: Add AI capabilities, billing, and prepare for production deployment.

- [ ] AI assistant layer
- [ ] Smart order routing suggestions
- [ ] Demand forecasting
- [ ] Subscription and plan management
- [ ] Feature gating per plan
- [ ] Usage tracking and limits
- [ ] Billing integration
- [ ] Audit log viewer UI
- [ ] Team and permissions management UI
- [ ] API rate limiting
- [ ] Production Docker configuration
- [ ] CI/CD pipeline
- [ ] Monitoring and alerting
- [ ] Performance optimization
- [ ] Security audit
- [ ] Production deployment

---

## Timeline Estimate & Current Status

| Phase | Description | Status |
|-------|----------|--------|
| Phases 1-6 | Core E-Commerce, Auth, Tenant | ✅ Complete |
| Phases 7-20 | Shipping, Billing, Advanced Integrations | ✅ Complete |
| Phase 21 | Enterprise Billing | ✅ Complete |
| Phase 22 | Supply Chain Core & Architecture Stabilization | ✅ Complete |
| Phase 23 | Next iteration (TBD) | 🔲 Next |

**Overall Status**: Backend API is functionally complete up to Phase 22. Frontend dashboard currently lags behind and requires significant UI component implementation.
