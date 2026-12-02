<template>
	<div class="manage-product-data">
		<header class="page-header">
			<h1>Manage Product Data</h1>
			<p class="subtitle">Allergen dictionary · Halal certifier library · Ingredient mappings · Product catalog — all synced to the OmniScan knowledge base</p>
		</header>

		<!-- Tabs -->
		<div class="tabs-bar">
			<button class="tab-button" :class="{ active: activeTab === 'allergen' }" @click="switchTab('allergen')">
				<svg class="tab-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
					<path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
				</svg>
				Allergen Dictionary
				<span class="tab-count-badge">{{ allergenTotal }}</span>
			</button>
			<button class="tab-button" :class="{ active: activeTab === 'halal' }" @click="switchTab('halal')">
				<svg class="tab-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
				</svg>
				Halal Logo Library
				<span class="tab-count-badge">{{ halalTotal }}</span>
			</button>
			<button class="tab-button" :class="{ active: activeTab === 'ingredient' }" @click="switchTab('ingredient')">
				<svg class="tab-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
				</svg>
				Ingredient Mappings
				<span class="tab-count-badge">{{ ingredientTotal }}</span>
			</button>
			<button class="tab-button" :class="{ active: activeTab === 'products' }" @click="switchTab('products')">
				<svg class="tab-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
					<line x1="3" y1="6" x2="21" y2="6"></line>
					<path d="M16 10a4 4 0 0 1-8 0"></path>
				</svg>
				Products
				<span class="tab-count-badge">{{ productTotal }}</span>
			</button>
		</div>

		<div class="content-card">
			<div v-if="activeTab === 'allergen'" class="controls-bar">
				<span class="section-title">{{ getTabTitle }}</span>
				<div class="action-controls">
					<div class="search-box">
						<svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<circle cx="11" cy="11" r="8"></circle>
							<line x1="21" y1="21" x2="16.65" y2="16.65"></line>
						</svg>
						<input v-model="searchQuery" type="text" placeholder="Search..." />
					</div>
					<button class="btn-add" @click="openCreateModal">
						<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
							<line x1="12" y1="5" x2="12" y2="19"></line>
							<line x1="5" y1="12" x2="19" y2="12"></line>
						</svg>
						{{ activeTab === 'allergen' ? 'Add Allergen' : 'Add New' }}
					</button>
				</div>
			</div>

			<div v-if="errorMessage" class="admin-error-banner">
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
				<span>{{ errorMessage }}</span>
				<button class="admin-error-retry" @click="fetchTabContent(activeTab)">Try again</button>
			</div>

			<!-- 1. ALLERGEN DICTIONARY -->
			<template v-else-if="activeTab === 'allergen'">
				<p v-if="!isLoading && allergenRows.length === 0" class="empty-note">No allergen records found.</p>
				<div v-else class="table-wrap">
					<table class="data-table">
						<thead>
							<tr>
								<th class="col-id">ID</th>
								<th>ALLERGEN</th>
								<th>SCIENTIFIC NAME</th>
								<th>MAPPINGS</th>
								<th>UPDATED</th>
								<th class="col-actions">ACTIONS</th>
							</tr>
						</thead>
						<tbody>
							<template v-if="isLoading && activeTab === 'allergen'">
								<tr v-for="n in 8" :key="'sk-' + n" class="allergen-sk-row">
									<td><div class="sk-cell shimmer" style="width:30px;height:12px"></div></td>
									<td><div class="sk-cell shimmer" style="width:100px;height:14px"></div></td>
									<td><div class="sk-cell shimmer" style="width:140px;height:12px"></div></td>
									<td><div class="sk-cell shimmer" style="width:30px;height:20px;border-radius:9999px"></div></td>
									<td><div class="sk-cell shimmer" style="width:80px;height:20px;border-radius:9999px"></div></td>
									<td><div class="sk-cell shimmer" style="width:70px;height:12px"></div></td>
									<td><div class="sk-cell shimmer" style="width:90px;height:28px;border-radius:9999px"></div></td>
								</tr>
							</template>
							<template v-else>
							<tr v-for="item in allergenRows" :key="item.id">
								<td class="cell-id">#{{ item.id }}</td>
								<td class="cell-allergen">{{ item.name }}</td>
								<td class="cell-aliases">{{ item.scientific_name || '—' }}</td>
								<td><span class="count-chip">{{ item.mapping_count }}</span></td>
								<td class="cell-updated">{{ formatDate(item.updated_at) }}</td>
								<td class="col-actions">
									<div class="actions-row">
										<button class="btn-edit" @click="openEditModal(item)">
											<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
												<path d="M12 20h9"></path>
												<path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
											</svg>
											Edit
										</button>
										<button class="btn-delete" @click="removeItem(item.id)" aria-label="Delete">
											<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
												<polyline points="3 6 5 6 21 6"></polyline>
												<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
											</svg>
										</button>
									</div>
								</td>
							</tr>
							</template>
						</tbody>
					</table>
				</div>
				<div v-if="allergenTotal > 0" class="pagination-bar">
					<span class="pagination-count">{{ allergenRangeLabel }}</span>
					<div class="pagination-controls">
						<button class="page-nav" :disabled="allergenPage === 1" @click="prevAllergenPage" aria-label="Previous page">
							<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
						</button>
						<template v-for="(item, idx) in allergenPageItems" :key="idx">
							<button
								v-if="item !== '...'"
								class="page-num"
								:class="{ active: item === allergenPage }"
								@click="goToAllergenPage(item as number)"
							>{{ item }}</button>
							<span v-else class="page-ellipsis">…</span>
						</template>
						<button class="page-nav" :disabled="allergenPage === allergenTotalPages" @click="nextAllergenPage" aria-label="Next page">
							<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
						</button>
					</div>
				</div>
			</template>

			<!-- 2. HALAL LOGO LIBRARY (card grid) -->
			<div v-else-if="activeTab === 'halal'">
				<!-- skeleton while halal logos load -->
				<div v-if="isLoading" class="certifier-grid" style="padding:24px">
					<div v-for="n in 6" :key="n" class="certifier-sk-card">
						<div class="certifier-sk-logo shimmer"></div>
						<div class="certifier-sk-line shimmer" style="width:60%;height:12px;margin-bottom:8px"></div>
						<div class="certifier-sk-line shimmer" style="width:80%;height:10px;margin-bottom:6px"></div>
						<div class="certifier-sk-line shimmer" style="width:50%;height:10px"></div>
					</div>
				</div>
				<template v-else>
				<!-- Header card — title/desc left, search+add right (matches mockup) -->
				<div class="halal-header-card">
					<div class="halal-header-inner">
						<div class="halal-header-text">
							<h3 class="halal-header-title">Maintain halal certifier library</h3>
						</div>
						<div class="halal-header-actions">
							<div class="search-box">
								<svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<circle cx="11" cy="11" r="8"></circle>
									<line x1="21" y1="21" x2="16.65" y2="16.65"></line>
								</svg>
								<input v-model="searchQuery" type="text" placeholder="Search..." />
							</div>
							<button class="btn-add" @click="openCreateModal">
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
									<line x1="12" y1="5" x2="12" y2="19"></line>
									<line x1="5" y1="12" x2="19" y2="12"></line>
								</svg>
								Add certifier
							</button>
						</div>
					</div>
				</div>

				<!-- Overdue banner -->
				<div v-if="overdueLogos.length > 0 || pendingLogos.length > 0" class="overdue-banner">
					<span v-if="overdueLogos.length > 0">
						Monthly check due. {{ overdueLogos.length }}
						{{ overdueLogos.length === 1 ? 'certifier hasn\'t' : 'certifiers haven\'t' }}
						been checked in over 30 days: {{ overdueLogos.map((l) => l.certifier).join(', ') }}.
					</span>
					<span v-if="pendingLogos.length > 0" class="overdue-banner-pending">
						Also, {{ pendingLogos.map((l) => l.certifier).join(', ') }}
						{{ pendingLogos.length === 1 ? 'has' : 'have' }} a new logo waiting for your decision.
					</span>
					<button v-if="overdueLogos.length > 0" class="overdue-banner-btn" @click="goToFirstOverdue">
						Go to first overdue
					</button>
				</div>

				<p v-if="filteredHalalLogos.length === 0" class="empty-note">No certifier records found.</p>
				<div v-else class="certifier-grid">
					<div
						v-for="logo in filteredHalalLogos"
						:key="logo.id"
						:ref="(el) => setCardRef(logo.id, el)"
						class="certifier-card"
						:class="{
							'certifier-card--inactive': !logo.is_active,
							'certifier-card--highlight': highlightedId === logo.id,
						}"
					>
						<div class="certifier-card-top">
							<button
								v-if="logo.logo_src"
								type="button"
								class="certifier-logo certifier-logo--clickable"
								:title="'Zoom: ' + logo.certifier"
								:aria-label="'Enlarge logo for ' + logo.certifier"
								@click="openLightbox(logo.logo_src, logo.certifier)"
							>
								<img
									:src="logo.logo_src"
									:alt="logo.certifier"
									class="certifier-logo-img"
									@error="(e) => ((e.target as HTMLImageElement).style.display = 'none')"
								/>
							</button>
							<div v-else class="certifier-logo">
								<span class="certifier-logo-fallback">☪</span>
							</div>
							<span class="status-badge" :class="logo.is_active ? 'status-active' : 'status-inactive'">
								{{ logo.is_active ? 'Active' : 'Inactive' }}
							</span>
						</div>
						<div class="certifier-body">
							<h3 class="certifier-name">
								{{ logo.certifier }}
								<span v-if="logo.country" class="country-tag">{{ logo.country }}</span>
							</h3>
							<p class="certifier-fullname">{{ logo.full_name }}</p>

							<!-- Status chip -->
							<div class="certifier-status-line">
								<span v-if="logo.has_pending" class="check-chip check-chip--pending">New logo found · decide</span>
								<span v-else-if="logo.overdue" class="check-chip check-chip--overdue">
									Overdue · {{ logo.days_since_checked != null ? logo.days_since_checked + ' days' : 'never' }}
								</span>
								<span v-else class="check-chip check-chip--ok">
									Checked {{ formatCheckedDate(logo.last_checked_at) }}
								</span>
							</div>

							<p class="certifier-matched">Matched in {{ logo.matched_scans_30d }} scans (30 days)</p>

							<a v-if="logo.source_url" :href="logo.source_url" target="_blank" rel="noopener" class="certifier-source">
								<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
									<polyline points="15 3 21 3 21 9"></polyline>
									<line x1="10" y1="14" x2="21" y2="3"></line>
								</svg>
								Official source
							</a>

							<!-- Re-scrape failure note -->
							<p v-if="rescrapeError[logo.id]" class="rescrape-error">
								{{ rescrapeError[logo.id] }}
								<button class="rescrape-retry" @click="rescrape(logo)">Try again</button>
								<span class="rescrape-error-hint">Use Edit to fix the direct link.</span>
							</p>
						</div>

						<!-- Actions: depend on state -->
						<div class="certifier-actions">
							<template v-if="!logo.is_active">
								<button class="cert-btn cert-btn-reactivate" @click="reactivate(logo)">Reactivate</button>
								<button class="cert-btn cert-btn-danger cert-btn-delete" @click="deleteInactiveLogo(logo)">Delete</button>
							</template>
							<template v-else-if="logo.has_pending">
								<button class="cert-btn cert-btn-primary" @click="openCompare(logo)">Compare logos</button>
								<button class="cert-btn cert-btn-edit" @click="markChecked(logo)">Mark as checked</button>
								<button class="cert-btn cert-btn-edit" @click="openEditModal(logo)">Edit</button>
								<button class="cert-btn cert-btn-danger" @click="confirmDeactivate(logo)">Deactivate</button>
							</template>
							<template v-else>
								<button
									class="cert-btn cert-btn-edit"
									:disabled="rescrapingId === logo.id"
									@click="rescrape(logo)"
								>
									{{ rescrapingId === logo.id ? 'Downloading…' : 'Re-scrape' }}
								</button>
								<button class="cert-btn cert-btn-edit" :disabled="rescrapingId === logo.id" @click="markChecked(logo)">
									Mark as checked
								</button>
								<button class="cert-btn cert-btn-edit" :disabled="rescrapingId === logo.id" @click="openEditModal(logo)">
									Edit
								</button>
								<button class="cert-btn cert-btn-danger" :disabled="rescrapingId === logo.id" @click="confirmDeactivate(logo)">
									Deactivate
								</button>
							</template>
						</div>
					</div>
				</div>
			</template>
			</div>

			<!-- 3. INGREDIENT MAPPINGS -->
			<template v-else-if="activeTab === 'ingredient'">
				<!-- Ingredient search / action row -->
				<div class="ingredient-controls-row">
					<div class="search-box">
						<svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
						<input v-model="searchQuery" type="text" placeholder="Search mappings..." />
					</div>
					<select v-model="ingredientAllergenFilter" class="allergen-dropdown-select">
						<option value="all">All Allergens</option>
						<option v-for="a in sortedAllergens" :key="a.id" :value="a.id">{{ a.name }}</option>
					</select>
					<span class="ingredient-count-label" style="margin-left:auto">
						Showing {{ ingredientMappings.length }} of {{ ingredientTotal }} mappings
					</span>
					<button class="btn-add" @click="openCreateModal">
						<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
						Add Mapping
					</button>
				</div>

				<div v-if="isLoading" class="im-skeleton">
					<div v-for="g in 3" :key="g" class="im-sk-group">
						<div class="im-sk-group-header shimmer"></div>
						<div v-for="r in 4" :key="r" class="im-sk-row shimmer"></div>
					</div>
				</div>
				<p v-else-if="pagedGroupedIngredients.length === 0" class="empty-note">No ingredient mapping records found.</p>
				<div v-else class="table-wrap">
					<template v-for="group in pagedGroupedIngredients" :key="group.allergen">
						<!-- Group header row -->
						<div class="allergen-group-header">
							<span class="allergen-chip">{{ group.allergen }}</span>
							<span class="group-count">{{ group.items.length }} mapping{{ group.items.length !== 1 ? 's' : '' }}</span>
						</div>
						<table class="data-table ingredient-group-table">
							<thead>
								<tr>
									<th class="col-id">ID</th>
									<th>RAW OCR TERM</th>
									<th>SIMPLIFIED CONSUMER TERM</th>
									<th class="col-actions">ACTIONS</th>
								</tr>
							</thead>
							<tbody>
								<tr v-for="ing in group.items" :key="ing.id">
									<td class="cell-id">#{{ ing.id }}</td>
									<td>
										<span class="scientific-term">{{ ing.scientific_term }}</span>
									</td>
									<td>
										<span class="simplified-term">{{ displaySimplified(ing.scientific_term, ing.simplified_term) }}</span>
									</td>
									<td class="col-actions">
										<div class="actions-row">
											<button class="btn-edit" @click="openEditModal(ing)">
												<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
													<path d="M12 20h9"></path>
													<path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
												</svg>
												Edit
											</button>
											<button class="btn-delete" @click="removeItem(ing.id)" aria-label="Delete">
												<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
													<polyline points="3 6 5 6 21 6"></polyline>
													<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
												</svg>
											</button>
										</div>
									</td>
								</tr>
							</tbody>
						</table>
					</template>
				</div>
				<div v-if="ingredientTotalPages > 1" class="pagination-bar">
					<span class="pagination-count">Showing {{ (ingredientPage - 1) * ingredientPageSize + 1 }}–{{ Math.min(ingredientPage * ingredientPageSize, ingredientTotal) }} of {{ ingredientTotal }}</span>
					<div class="pagination-controls">
						<button class="page-nav" :disabled="ingredientPage === 1" @click="ingredientPage > 1 && ingredientPage--" aria-label="Previous">
							<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
						</button>
						<span class="pagination-count">{{ ingredientPage }} / {{ ingredientTotalPages }}</span>
						<button class="page-nav" :disabled="ingredientPage === ingredientTotalPages" @click="ingredientPage < ingredientTotalPages && ingredientPage++" aria-label="Next">
							<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
						</button>
					</div>
				</div>
			</template>

			<!-- 4. PRODUCTS TAB -->
			<template v-else-if="activeTab === 'products'">
				<!-- Toolbar -->
				<div class="products-controls-bar">
					<span class="section-title">Product Catalog &amp; Pantry Categories</span>
					<div class="products-controls-right">
						<div class="search-box">
							<svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<circle cx="11" cy="11" r="8"></circle>
								<line x1="21" y1="21" x2="16.65" y2="16.65"></line>
							</svg>
							<input v-model="productSearch" type="text" placeholder="Search..." />
						</div>
						<select v-model="productSort" class="products-select">
							<option value="most_used">Sort: Most used</option>
							<option value="name_asc">Sort: A → Z</option>
							<option value="name_desc">Sort: Z → A</option>
						</select>
						<select v-model="productCategoryFilter" class="products-select">
							<option value="all">All categories</option>
							<option v-for="cat in PRODUCT_CATEGORIES" :key="cat" :value="cat">{{ cat }}</option>
						</select>
						<button class="btn-manage-categories" @click="showManageCategories = true">Manage Categories</button>
					</div>
				</div>

				<!-- Error banner -->
				<div v-if="productError" class="admin-error-banner">
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
					<span>{{ productError }}</span>
					<button class="admin-error-retry" @click="fetchProducts()">Try again</button>
				</div>

				<!-- Table -->
				<div v-else class="table-wrap">
					<table class="data-table products-table">
						<thead>
							<tr>
								<th class="col-id">ID</th>
								<th>PRODUCT</th>
								<th>CATEGORY</th>
								<th>USAGE</th>
								<th class="col-actions">ACTIONS</th>
							</tr>
						</thead>
						<tbody>
							<!-- Loading skeletons -->
							<template v-if="productIsLoading">
								<tr v-for="n in 8" :key="'psk-' + n" class="product-sk-row">
									<td><div class="sk-cell shimmer" style="width:36px;height:12px"></div></td>
									<td>
										<div class="sk-cell shimmer" style="width:160px;height:14px;margin-bottom:7px"></div>
										<div class="sk-cell shimmer" style="width:110px;height:11px"></div>
									</td>
									<td><div class="sk-cell shimmer" style="width:90px;height:22px;border-radius:9999px"></div></td>
									<td><div class="sk-cell shimmer" style="width:70px;height:12px"></div></td>
									<td><div class="sk-cell shimmer" style="width:56px;height:28px;border-radius:20px"></div></td>
								</tr>
							</template>

							<!-- Empty state -->
							<template v-else-if="productRows.length === 0">
								<tr>
									<td colspan="5" class="products-empty-cell">
										<div class="products-empty">
											<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
												<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
												<line x1="3" y1="6" x2="21" y2="6"></line>
												<path d="M16 10a4 4 0 0 1-8 0"></path>
											</svg>
											<p>{{ productSearch || productCategoryFilter !== 'all' ? 'No products match your search.' : 'No products found in any consumer pantry.' }}</p>
										</div>
									</td>
								</tr>
							</template>

							<!-- Data rows -->
							<template v-else>
								<tr
									v-for="row in productRows"
									:key="row.id"
									:ref="(el) => setProductRowRef(row.id, el)"
									class="product-row"
									:class="{ 'product-row--highlight': productHighlightId === row.id }"
								>
									<td class="cell-id">#{{ row.id }}</td>
									<td class="product-cell-name">
										<div class="product-name-line">
											<button
												v-if="row.thumb"
												type="button"
												class="product-thumb-wrap product-thumb--clickable"
												:title="'Zoom: ' + row.product_name"
												:aria-label="'Enlarge product image for ' + row.product_name"
												@click="openLightbox(row.thumb, row.product_name)"
											>
												<img :src="row.thumb" :alt="row.product_name" class="product-thumb" @error="(e) => ((e.target as HTMLImageElement).style.display = 'none')" />
											</button>
											<span v-else class="product-thumb-wrap product-thumb-placeholder"></span>
											<span class="product-name-text">{{ row.product_name }}</span>
										</div>
										<div class="product-meta-line">
											<span
												class="halal-badge"
												:class="{
													'halal-ok': row.halal_status.kind === 'certified',
													'halal-no': row.halal_status.kind === 'none',
													'halal-doubt': row.halal_status.kind === 'unverified',
												}"
											>{{ row.halal_status.kind === 'certified' ? 'Halal' : row.halal_status.kind === 'unverified' ? 'Unverified' : 'No logo' }}</span>
											<span v-if="row.allergens_detected.length" class="product-allergens">Allergens: {{ row.allergens_detected.join(', ') }}</span>
											<span v-else class="product-allergens product-allergens--none">No allergens detected</span>
										</div>
									</td>
									<td>
										<span class="category-pill" :class="'cat--' + row.category.toLowerCase().replace(/[^a-z]/g, '-')">{{ row.category }}</span>
									</td>
									<td class="product-cell-usage">{{ row.pantry_count }} {{ row.pantry_count === 1 ? 'pantry' : 'pantries' }}</td>
									<td class="col-actions">
										<button class="btn-edit" @click="editingProduct = { id: row.id, product_name: row.product_name, brand_name: row.brand_name, category: row.category }">
											<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
												<path d="M12 20h9"></path>
												<path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
											</svg>
											Edit
										</button>
									</td>
								</tr>
							</template>
						</tbody>
					</table>
				</div>

				<!-- Pagination -->
				<div v-if="!productIsLoading && productTotalPages > 1" class="pagination-bar">
					<span class="pagination-count">
						Showing {{ (productPage - 1) * PRODUCT_PAGE_SIZE + 1 }}–{{ Math.min(productPage * PRODUCT_PAGE_SIZE, productTotalFiltered) }} of {{ productTotalFiltered }}
					</span>
					<div class="pagination-controls">
						<button class="page-nav" :disabled="productPage === 1" @click="productPage > 1 && productPage--" aria-label="Previous page">
							<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
						</button>
						<span class="pagination-count">{{ productPage }} / {{ productTotalPages }}</span>
						<button class="page-nav" :disabled="productPage === productTotalPages" @click="productPage < productTotalPages && productPage++" aria-label="Next page">
							<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
						</button>
					</div>
				</div>
			</template>
		</div>

		<!-- ══════════════════ CREATE / EDIT MODAL ══════════════════ -->
		<Teleport to="body">
			<div v-if="modalOpen" class="modal-overlay" @click.self="requestClose">
				<div class="modal" role="dialog" aria-modal="true">
					<div class="modal-header">
						<h2 class="modal-title">{{ modalMode === 'create' ? 'Add' : 'Edit' }} {{ tabSingular }}</h2>
						<button class="modal-close" @click="requestClose" aria-label="Close">
							<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
								<line x1="18" y1="6" x2="6" y2="18"></line>
								<line x1="6" y1="6" x2="18" y2="18"></line>
							</svg>
						</button>
					</div>

					<div class="modal-body">
						<!-- Allergen form -->
						<template v-if="activeTab === 'allergen'">
							<label class="field">
								<span class="field-label">Allergen name *</span>
								<input v-model="form.name" type="text" class="field-input" placeholder="e.g. Gluten" />
							</label>
							<label class="field">
								<span class="field-label">Scientific name</span>
								<input v-model="form.scientific_name" type="text" class="field-input" placeholder="e.g. Triticum aestivum" />
							</label>

							<!-- Mappings / Aliases tag editor -->
							<div class="field">
								<span class="field-label">Mappings / Aliases ({{ aliasTags.length }})</span>
								<div class="tag-input" @click="($refs.aliasField as HTMLInputElement)?.focus()">
									<span v-for="(tag, idx) in aliasTags" :key="idx" class="tag-chip">
										{{ tag }}
										<button type="button" class="tag-remove" aria-label="Remove alias" @click.stop="removeAliasTag(idx)">
											<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
												<line x1="18" y1="6" x2="6" y2="18"></line>
												<line x1="6" y1="6" x2="18" y2="18"></line>
											</svg>
										</button>
									</span>
									<input
										ref="aliasField"
										v-model="aliasInput"
										class="tag-field"
										:placeholder="aliasTags.length ? 'Add alias…' : 'e.g. wheat, barley, rye'"
										@keydown="onAliasKeydown"
										@blur="addAliasTag"
									/>
								</div>
								<span class="field-hint">Press Enter or comma to add. These become ingredient mappings linked to this allergen.</span>
								<p v-if="aliasError" class="modal-error">{{ aliasError }}</p>
							</div>
						</template>

						<!-- Halal certifier form -->
						<template v-else-if="activeTab === 'halal'">
							<label class="field">
								<span class="field-label">Certifier code *</span>
								<input v-model="form.certifier" type="text" class="field-input" placeholder="e.g. JAKIM" />
							</label>
							<label class="field">
								<span class="field-label">Full name</span>
								<input v-model="form.full_name" type="text" class="field-input" placeholder="e.g. Jabatan Kemajuan Islam Malaysia" />
							</label>
							<label class="field">
								<span class="field-label">Country</span>
								<input v-model="form.country" type="text" class="field-input" placeholder="e.g. Malaysia" />
							</label>
							<label class="field">
								<span class="field-label">Official source URL</span>
								<input v-model="form.source_url" type="text" class="field-input" placeholder="https://…" />
							</label>
							<label class="field">
								<span class="field-label">Direct logo image link (https://…)</span>
								<input v-model="form.direct_logo_url" type="text" class="field-input" placeholder="https://…/logo.png" />
								<span class="field-hint">
									Re-scrape downloads the image from this direct link. The last-checked date updates automatically.
								</span>
							</label>
							<input v-model="form.image_path" type="hidden" />
						</template>

						<!-- Ingredient mapping form -->
						<template v-else-if="activeTab === 'ingredient'">
							<label class="field">
								<span class="field-label">Scientific / Raw OCR string *</span>
								<input v-model="form.scientific_term" type="text" class="field-input" placeholder="e.g. sodium caseinate (E469)" />
								<span class="field-hint">The complex chemical name or raw package string detected by AI/OCR.</span>
							</label>
							<label class="field">
								<span class="field-label">Simplified consumer term</span>
								<input v-model="form.simplified_term" type="text" class="field-input" placeholder="e.g. milk protein" />
								<span class="field-hint">Plain, everyday language shown to users in the client app.</span>
							</label>
							<label class="field">
								<span class="field-label">Mapped allergen / category *</span>
								<select v-model.number="form.allergen_id" class="field-input">
									<option :value="undefined" disabled>Select an allergen…</option>
									<option v-for="a in sortedAllergens" :key="a.id" :value="a.id">{{ a.name }}</option>
								</select>
							</label>
						</template>

						<p v-if="modalError" class="modal-error">{{ modalError }}</p>
					</div>

					<div class="modal-footer">
						<button class="btn-modal-cancel" :disabled="saving" @click="requestClose">Cancel</button>
						<button class="btn-modal-save" :disabled="saving" @click="saveModal">
							{{ saving ? 'Saving…' : (modalMode === 'create' ? 'Create' : 'Save Changes') }}
						</button>
					</div>
				</div>
			</div>
		</Teleport>

		<!-- Unsaved changes confirmation -->
		<ConfirmDiscardModal
			:open="showDiscardConfirm"
			:discard-label="discardLabel"
			@keep="onKeepEditing"
			@discard="onDiscard"
		/>

		<!-- Delete record confirmation -->
		<ConfirmDeleteModal
			:open="showDeleteConfirm"
			:busy="deleting"
			title="Delete record"
			message="Delete this record from the knowledge base? This cannot be undone."
			confirm-label="Delete"
			@cancel="cancelDelete"
			@confirm="confirmDelete"
		/>

		<!-- ══════════════════ COMPARE LOGOS DIALOG ══════════════════ -->
		<Teleport to="body">
			<div v-if="compareDialog.open && compareDialog.logo" class="modal-overlay" @click.self="compareDialog.open = false">
				<div class="modal" role="dialog" aria-modal="true">
					<div class="modal-header">
						<h2 class="modal-title">Compare {{ compareDialog.logo.certifier }} logos</h2>
						<button class="modal-close" @click="compareDialog.open = false" aria-label="Close">
							<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
								<line x1="18" y1="6" x2="6" y2="18"></line>
								<line x1="6" y1="6" x2="18" y2="18"></line>
							</svg>
						</button>
					</div>
					<div class="modal-body">
						<div class="compare-grid">
							<div class="compare-tile">
								<span class="compare-tile-label">Current</span>
								<div class="compare-img-wrap">
									<img v-if="compareDialog.logo.logo_src" :src="compareDialog.logo.logo_src" class="compare-img" alt="Current logo" />
									<span v-else class="certifier-logo-fallback">☪</span>
								</div>
								<span class="compare-tile-sub">Saved {{ formatCheckedDate(compareDialog.logo.last_checked_at) }}</span>
							</div>
							<div class="compare-tile">
								<span class="compare-tile-label">New logo</span>
								<div class="compare-img-wrap">
									<img v-if="compareDialog.logo.pending_logo_src" :src="compareDialog.logo.pending_logo_src" class="compare-img" alt="New logo" />
									<span v-else class="certifier-logo-fallback">☪</span>
								</div>
								<span class="compare-tile-sub">Downloaded today</span>
							</div>
						</div>
						<p class="compare-note">
							Re-scrape always ends here. The system doesn't guess whether the logo changed; you compare
							the two images.
						</p>
					</div>
					<div class="modal-footer">
						<button class="btn-modal-cancel" :disabled="resolving" @click="resolveCompare('keep')">Keep current</button>
						<button class="btn-modal-save cert-btn-primary-solid" :disabled="resolving" @click="resolveCompare('use_new')">
							Use new logo
						</button>
					</div>
				</div>
			</div>
		</Teleport>

		<!-- ══════════════════ DEACTIVATE CONFIRMATION ══════════════════ -->
		<Teleport to="body">
			<div v-if="deactivateDialog.open && deactivateDialog.logo" class="modal-overlay" @click.self="deactivateDialog.open = false">
				<div class="modal" role="dialog" aria-modal="true">
					<div class="modal-header">
						<h2 class="modal-title">Deactivate {{ deactivateDialog.logo.certifier }}?</h2>
						<button class="modal-close" @click="deactivateDialog.open = false" aria-label="Close">
							<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
								<line x1="18" y1="6" x2="6" y2="18"></line>
								<line x1="6" y1="6" x2="18" y2="18"></line>
							</svg>
						</button>
					</div>
					<div class="modal-body">
						<p class="merge-copy">
							The AI stops matching its logo. {{ deactivateDialog.logo.matched_scans_30d }} scans in the last
							30 days used it, and those products will show as 'Unverified logo.' You can reactivate any time.
						</p>
					</div>
					<div class="modal-footer">
						<button class="btn-modal-cancel" :disabled="deactivating" @click="deactivateDialog.open = false">Cancel</button>
						<button class="btn-modal-save cert-btn-danger-solid" :disabled="deactivating" @click="doDeactivate">
							{{ deactivating ? 'Deactivating…' : 'Deactivate' }}
						</button>
					</div>
				</div>
			</div>
		</Teleport>

		<!-- ══════════════════ HALAL TOAST ══════════════════ -->
		<Teleport to="body">
			<div v-if="halalToast.visible" class="product-toast">{{ halalToast.message }}</div>
		</Teleport>

		<!-- ══════════════════ IMAGE LIGHTBOX (zoom) ══════════════════ -->
		<ImageLightbox
			:is-open="lightbox.open"
			:src="lightbox.src"
			:alt="lightbox.title"
			@close="lightbox.open = false"
		/>

		<!-- ══════════════════ MANAGE CATEGORIES MODAL ══════════════════ -->
		<ManageCategoriesModal
			:open="showManageCategories"
			@close="showManageCategories = false"
			@categories-changed="onCategoriesChanged"
		/>

		<!-- ══════════════════ EDIT PRODUCT MODAL ══════════════════ -->
		<EditProductModal
			:open="!!editingProduct"
			:product="editingProduct"
			@close="editingProduct = null"
			@saved="onProductSaved"
		/>

		<!-- ══════════════════ ADD ALLERGEN MODAL ══════════════════ -->
		<AddAllergenModal
			:open="showAddAllergen"
			:existing-allergens="allergens"
			@close="showAddAllergen = false"
			@created="onAllergenCreated"
			@edit-existing="onAllergenEditExisting"
		/>
	</div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'
import { apiFetch, ApiError } from '@/utils/api'
import ConfirmDiscardModal from '@/components/admin/ConfirmDiscardModal.vue'
import ConfirmDeleteModal from '@/components/admin/ConfirmDeleteModal.vue'
import ManageCategoriesModal from '@/components/admin/ManageCategoriesModal.vue'
import EditProductModal from '@/components/admin/EditProductModal.vue'
import AddAllergenModal from '@/components/admin/AddAllergenModal.vue'
import ImageLightbox from '@/components/ImageLightbox.vue'

type TabType = 'allergen' | 'halal' | 'ingredient' | 'products'

interface ProductCatalogRow {
	id: number
	brand_name: string
	product_name: string
	thumb: string | null
	halal_status: { label: string; kind: 'certified' | 'unverified' | 'none' }
	allergens_detected: string[]
	pantry_count: number
	category: string
}

interface AllergenMapping {
	id: number
	scientific_term: string
	simplified_term: string
}

interface AllergenRow {
	id: number
	name: string
	scientific_name: string
	mapping_count: number
	updated_at: string
	mappings?: AllergenMapping[]
	aliases?: string[]
}

interface CertifierRow {
	id: number
	certifier: string
	full_name: string
	image_path: string
	source_url: string
	is_accredited: boolean
	logo_src: string | null
	country: string | null
	is_active: boolean
	last_checked_at: string | null
	days_since_checked: number | null
	overdue: boolean
	matched_scans_30d: number
	has_pending: boolean
	pending_logo_src: string | null
}

interface MappingRow {
	id: number
	scientific_term: string
	simplified_term: string
	allergen_id: number
	allergen_name: string
	updated_at: string
}

const activeTab = ref<TabType>('allergen')

// ── Image lightbox (product / certifier logos) ───────────────────────────
const lightbox = ref<{ open: boolean; src: string; title: string }>({
	open: false,
	src: '',
	title: '',
})

function openLightbox(src: string | null | undefined, title: string): void {
	if (!src) return
	lightbox.value = { open: true, src, title }
}
const searchQuery = ref('')
const ingredientAllergenFilter = ref<'all' | number>('all')
const isLoading = ref(false)
const errorMessage = ref<string | null>(null)

// Full allergen list (unpaginated) — feeds dropdowns and the product filter.
const allergens = ref<AllergenRow[]>([])
// Current server page of the Allergen Dictionary table.
const allergenRows = ref<AllergenRow[]>([])
const halalLogos = ref<CertifierRow[]>([])
// Current server page of Ingredient Mappings.
const ingredientMappings = ref<MappingRow[]>([])

// Tab badge totals (loaded in parallel on mount, kept fresh after changes).
const allergenTotal = ref(0)
const halalTotal = ref(0)
const ingredientTotal = ref(0)
const productTotal = ref(0)

// ─── Products tab state ───────────────────────────────────────────────────────
const PRODUCT_PAGE_SIZE = 15
const productRows = ref<ProductCatalogRow[]>([])
const productPage = ref(1)
const productTotalFiltered = ref(0)
const productTotalPages = computed(() => Math.max(1, Math.ceil(productTotalFiltered.value / PRODUCT_PAGE_SIZE)))
const productSearch = ref('')
const productSort = ref('most_used')
const productCategoryFilter = ref('all')
const productIsLoading = ref(false)
const productError = ref<string | null>(null)
// ID of the row to highlight (from ?highlight= URL param)
const productHighlightId = ref<number | null>(null)
// Ref map: id → row <tr> element, used for scroll-into-view
const productRowRefs = ref<Record<number, HTMLElement | null>>({})
let productHighlightTimer: ReturnType<typeof setTimeout> | null = null

function setProductRowRef(id: number, el: unknown): void {
	productRowRefs.value[id] = (el as HTMLElement) ?? null
}

// ─── Category list (dynamic — backed by GET /api/admin/categories) ────────────
// Loaded on mount and refreshed after any Manage Categories change.
// Falls back to the static list so the dropdown is never empty on a fetch error.
const FALLBACK_CATEGORIES = [
	'Canned Goods', 'Instant Noodles', 'Condiments & Sauces',
	'Dairy', 'Snacks', 'Beverages', 'Grains', 'Uncategorized',
]
const PRODUCT_CATEGORIES = ref<string[]>(FALLBACK_CATEGORIES)
const showManageCategories = ref(false)
const showAddAllergen = ref(false)

// ─── Edit Product modal state ─────────────────────────────────────────────────
interface EditableProduct {
	id: number
	product_name: string
	brand_name: string
	category: string
}
const editingProduct = ref<EditableProduct | null>(null)

function onProductSaved(updated: { id: number; product_name: string; brand_name: string; category: string }): void {
	// Update the row in-place so the table reflects the change without a full refetch.
	const row = productRows.value.find((r) => r.id === updated.id)
	if (row) {
		row.product_name = updated.product_name
		row.brand_name   = updated.brand_name
		row.category     = updated.category
	}
	editingProduct.value = null
}

async function fetchCategoryList(): Promise<void> {
	try {
		const data = await apiFetch<{ success: boolean; categories: Array<{ name: string; is_locked: boolean }> }>(
			'/api/admin/categories',
			{ isAdmin: true },
		)
		if (data.categories?.length) {
			PRODUCT_CATEGORIES.value = data.categories.map((c) => c.name)
		}
	} catch {
		// Non-fatal: the dropdown keeps working with whatever list it already has.
	}
}

/** Called when ManageCategoriesModal emits 'categories-changed'. */
async function onCategoriesChanged(): Promise<void> {
	// Refresh the category dropdown options.
	await fetchCategoryList()
	// If the Products tab is currently visible, re-fetch to pick up new counts/names.
	if (activeTab.value === 'products') {
		void fetchProducts({ resetPage: false })
	}
}

/** Called when AddAllergenModal emits 'created'. Refreshes the allergen tab. */
async function onAllergenCreated(_payload: { id: number; name: string }): Promise<void> {
	showAddAllergen.value = false
	await fetchTabContent('allergen')
	await refreshAfterAllergenChange()
	// The new allergen now appears in the table. The admin can click Edit if needed.
	// (Chaining openEditModal here caused a modal loop — intentionally removed.)
}

/** Called when AddAllergenModal emits 'edit-existing'. Opens the edit modal for that allergen. */
function onAllergenEditExisting(id: number): void {
	showAddAllergen.value = false
	// allergenRows may not contain the row if it's on a different page; fetch it.
	const existing = allergens.value.find((a) => a.id === id)
	if (existing) {
		openEditModal(existing)
	} else {
		// Fall back: navigate to page 1 and let the user find the row.
		allergenPage.value = 1
		void fetchTabContent('allergen')
	}
}

let productSearchTimer: ReturnType<typeof setTimeout> | null = null

interface PaginationInfo {
	page: number
	page_size: number
	total: number
	total_pages: number
}

// ─── Halal lifecycle state (Feature C) ──────────────────────────────────────
const rescrapingId = ref<number | null>(null)
const rescrapeError = ref<Record<number, string>>({})
const highlightedId = ref<number | null>(null)
const compareDialog = ref<{ open: boolean; logo: CertifierRow | null }>({ open: false, logo: null })
const deactivateDialog = ref<{ open: boolean; logo: CertifierRow | null }>({ open: false, logo: null })
const halalToast = ref<{ visible: boolean; message: string }>({ visible: false, message: '' })
const resolving = ref(false)
const deactivating = ref(false)
let halalToastTimer: ReturnType<typeof setTimeout> | null = null
let highlightTimer: ReturnType<typeof setTimeout> | null = null
const cardRefs = ref<Record<number, HTMLElement | null>>({})

function setCardRef(id: number, el: unknown): void {
	cardRefs.value[id] = (el as HTMLElement) ?? null
}

// ─── Modal state ──────────────────────────────────────────────────────────────
const modalOpen = ref(false)
const modalMode = ref<'create' | 'edit'>('create')
const modalError = ref<string | null>(null)
const saving = ref(false)
const editingId = ref<number | null>(null)
const form = ref<Record<string, any>>({})

// ─── Unsaved-changes tracking ───────────────────────────────────────────────
const baselineSnapshot = ref<string>('')
const showDiscardConfirm = ref(false)

/**
 * Produce a stable serialization of the current editing surface so the dirty
 * check is order- and case-insensitive for alias tags. Object fields are read
 * in a fixed key order; the alias array is lowercased and sorted.
 */
function snapshotOf(formVal: Record<string, any>, aliases: string[]): string {
	const keys = Object.keys(formVal).sort()
	const orderedForm: Record<string, any> = {}
	for (const k of keys) orderedForm[k] = formVal[k]
	const normalizedAliases = [...aliases].map((a) => a.trim().toLowerCase()).sort()
	return JSON.stringify({ form: orderedForm, aliases: normalizedAliases })
}

const isDirty = computed(() => snapshotOf(form.value, aliasTags.value) !== baselineSnapshot.value)

// ─── Alias/mapping editor state (Allergen modal only)
const aliasTags = ref<string[]>([])
const aliasInput = ref('')
const aliasError = ref<string | null>(null)
// Snapshot of the aliases as loaded, so we only PUT the mapping sync when changed.
const aliasOriginal = ref<string[]>([])

const ALLERGEN_NAME_RE = /^[A-Za-z\s\-]+$/
const ALIAS_RE         = /^[A-Za-z\s\-]+$/

function addAliasTag(): void {
	const raw = aliasInput.value.trim().replace(/,+$/, '').trim()
	if (!raw) return
	aliasError.value = null
	// Support pasting a comma-separated batch.
	const parts = raw.split(',').map((p) => p.trim()).filter(Boolean)
	for (const p of parts) {
		if (p.length > 50) {
			aliasError.value = `"${p}" exceeds the 50-character limit.`
			return
		}
		if (!ALIAS_RE.test(p)) {
			aliasError.value = `"${p}" — only letters, spaces, and hyphens are allowed.`
			return
		}
		if (!aliasTags.value.some((t) => t.toLowerCase() === p.toLowerCase())) {
			aliasTags.value.push(p)
		}
	}
	aliasInput.value = ''
}

function removeAliasTag(index: number): void {
	aliasTags.value.splice(index, 1)
}

function onAliasKeydown(e: KeyboardEvent): void {
	if (e.key === 'Enter' || e.key === ',') {
		e.preventDefault()
		addAliasTag()
	} else if (e.key === 'Backspace' && aliasInput.value === '' && aliasTags.value.length) {
		aliasTags.value.pop()
	}
}

function aliasesChanged(): boolean {
	if (aliasTags.value.length !== aliasOriginal.value.length) return true
	const a = [...aliasTags.value].map((s) => s.toLowerCase()).sort()
	const b = [...aliasOriginal.value].map((s) => s.toLowerCase()).sort()
	return a.some((v, i) => v !== b[i])
}

const getTabTitle = computed(() => {
	if (activeTab.value === 'halal') return 'Maintain halal certifier library'
	if (activeTab.value === 'ingredient') return 'Refine ingredient → allergen mappings'
	return 'Update allergen dictionary'
})

// ─── Halal lifecycle actions (Feature C) ────────────────────────────────────
function showHalalToast(message: string): void {
	halalToast.value = { visible: true, message }
	if (halalToastTimer) clearTimeout(halalToastTimer)
	halalToastTimer = setTimeout(() => {
		halalToast.value = { visible: false, message: '' }
	}, 3000)
}

/** Date like "Oct 2", or "Never checked" when null. */
function formatCheckedDate(iso: string | null): string {
	if (!iso) return 'Never checked'
	const d = new Date(iso)
	if (Number.isNaN(d.getTime())) return 'Never checked'
	return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

async function rescrape(logo: CertifierRow): Promise<void> {
	rescrapingId.value = logo.id
	delete rescrapeError.value[logo.id]
	try {
		const res = await apiFetch<{ success: boolean; error?: string; current?: string; pending?: string }>(
			'/api/halal_logo/rescrape',
			{ method: 'POST', body: { id: logo.id }, isAdmin: true }
		)
		if (!res.success) {
			rescrapeError.value = {
				...rescrapeError.value,
				[logo.id]: 'Couldn\'t download the logo. The link may have changed or the site may be down.',
			}
			return
		}
		await fetchHalalLogos()
		// Open the compare dialog automatically on the refreshed row.
		const refreshed = halalLogos.value.find((l) => l.id === logo.id)
		if (refreshed) openCompare(refreshed)
	} catch {
		rescrapeError.value = {
			...rescrapeError.value,
			[logo.id]: 'Couldn\'t download the logo. The link may have changed or the site may be down.',
		}
	} finally {
		rescrapingId.value = null
	}
}

function openCompare(logo: CertifierRow): void {
	compareDialog.value = { open: true, logo }
}

async function resolveCompare(decision: 'keep' | 'use_new'): Promise<void> {
	const logo = compareDialog.value.logo
	if (!logo) return
	resolving.value = true
	try {
		await apiFetch('/api/halal_logo/resolve-rescrape', {
			method: 'POST',
			body: { id: logo.id, decision },
			isAdmin: true,
		})
		compareDialog.value = { open: false, logo: null }
		showHalalToast(
			decision === 'use_new'
				? `Logo updated. ${logo.certifier} marked as checked.`
				: `Keep current: ${logo.certifier} marked as checked. Logo unchanged.`
		)
		await fetchHalalLogos()
	} catch (err) {
		errorMessage.value = err instanceof ApiError ? err.message : 'Failed to resolve re-scrape.'
	} finally {
		resolving.value = false
	}
}

async function markChecked(logo: CertifierRow): Promise<void> {
	try {
		await apiFetch('/api/halal_logo/mark-checked', {
			method: 'POST',
			body: { id: logo.id },
			isAdmin: true,
		})
		showHalalToast(`${logo.certifier} marked as checked.`)
		await fetchHalalLogos()
	} catch (err) {
		errorMessage.value = err instanceof ApiError ? err.message : 'Failed to mark as checked.'
	}
}

function confirmDeactivate(logo: CertifierRow): void {
	deactivateDialog.value = { open: true, logo }
}

async function doDeactivate(): Promise<void> {
	const logo = deactivateDialog.value.logo
	if (!logo) return
	deactivating.value = true
	try {
		await apiFetch('/api/halal_logo', {
			method: 'PUT',
			body: { id: logo.id, is_active: false },
			isAdmin: true,
		})
		deactivateDialog.value = { open: false, logo: null }
		showHalalToast(`${logo.certifier} deactivated.`)
		await fetchHalalLogos()
	} catch (err) {
		errorMessage.value = err instanceof ApiError ? err.message : 'Failed to deactivate certifier.'
	} finally {
		deactivating.value = false
	}
}

async function reactivate(logo: CertifierRow): Promise<void> {
	try {
		await apiFetch('/api/halal_logo', {
			method: 'PUT',
			body: { id: logo.id, is_active: true },
			isAdmin: true,
		})
		showHalalToast(`${logo.certifier} reactivated.`)
		await fetchHalalLogos()
	} catch (err) {
		errorMessage.value = err instanceof ApiError ? err.message : 'Failed to reactivate certifier.'
	}
}

async function deleteInactiveLogo(logo: CertifierRow): Promise<void> {
	if (logo.is_active) return
	if (!window.confirm('Delete this logo permanently?')) return
	try {
		await apiFetch(`/api/halal_logo?id=${logo.id}`, { method: 'DELETE', isAdmin: true })
		showHalalToast(`${logo.certifier} deleted.`)
		await fetchHalalLogos()
	} catch (err) {
		errorMessage.value = err instanceof ApiError ? err.message : 'Failed to delete logo.'
	}
}

function goToFirstOverdue(): void {
	const first = overdueLogos.value[0]
	if (!first) return
	const el = cardRefs.value[first.id]
	if (el && typeof el.scrollIntoView === 'function') {
		el.scrollIntoView({ behavior: 'smooth', block: 'center' })
	}
	highlightedId.value = first.id
	if (highlightTimer) clearTimeout(highlightTimer)
	highlightTimer = setTimeout(() => {
		highlightedId.value = null
	}, 2500)
}

const tabSingular = computed(() => {
	if (activeTab.value === 'halal') return 'Certifier'
	if (activeTab.value === 'ingredient') return 'Ingredient Mapping'
	return 'Allergen'
})

// ─── Filtering ──────────────────────────────────────────────────────────────
// ─── Allergen Dictionary pagination (server-side) ───────────────────────────
const ALLERGEN_PAGE_SIZE = 10
const allergenPage = ref(1)

const allergenTotalPages = computed(() =>
	Math.max(1, Math.ceil(allergenTotal.value / ALLERGEN_PAGE_SIZE)),
)

// Human-readable "Showing X–Y of Z" range for the current page.
const allergenRangeLabel = computed(() => {
	const total = allergenTotal.value
	if (total === 0) return 'No records'
	const start = (allergenPage.value - 1) * ALLERGEN_PAGE_SIZE + 1
	const end = Math.min(allergenPage.value * ALLERGEN_PAGE_SIZE, total)
	return `Showing ${start}–${end} of ${total}`
})

// Array of page numbers with '...' markers (first/last always shown, window of ±2 around current).
const allergenPageItems = computed<(number | '...')[]>(() => {
	const total = allergenTotalPages.value
	const current = allergenPage.value
	const MAX = 10
	if (total <= MAX) {
		return Array.from({ length: total }, (_, i) => i + 1)
	}
	const items: (number | '...')[] = []
	const SIBLINGS = 2
	const left = Math.max(2, current - SIBLINGS)
	const right = Math.min(total - 1, current + SIBLINGS)
	items.push(1)
	if (left > 2) items.push('...')
	for (let p = left; p <= right; p++) items.push(p)
	if (right < total - 1) items.push('...')
	items.push(total)
	return items
})

function goToAllergenPage(p: number): void {
	if (p < 1 || p > allergenTotalPages.value) return
	allergenPage.value = p
}
function nextAllergenPage(): void {
	if (allergenPage.value < allergenTotalPages.value) allergenPage.value++
}
function prevAllergenPage(): void {
	if (allergenPage.value > 1) allergenPage.value--
}


// Allergen list sorted A-Z for dropdowns (ingredient filter + mapping modal),
// matching the alphabetical ordering used elsewhere (Epic 9 deliverable 3).
const sortedAllergens = computed(() => [...allergens.value].sort((a, b) => a.name.localeCompare(b.name)))

const filteredHalalLogos = computed(() => {
	const q = searchQuery.value.trim().toLowerCase()
	if (!q) return halalLogos.value
	return halalLogos.value.filter((c) => c.certifier.toLowerCase().includes(q) || c.full_name.toLowerCase().includes(q))
})

// Overdue / pending certifiers power the amber reminder banner. Only active
// certifiers can be "overdue" — deactivated ones aren't matched by the AI.
const overdueLogos = computed(() => halalLogos.value.filter((l) => l.is_active && l.overdue))
const pendingLogos = computed(() => halalLogos.value.filter((l) => l.has_pending))

// ─── Ingredient Mappings pagination (server-side) ───────────────────────────
const INGREDIENT_PAGE_SIZE = 20
const ingredientPageSize = INGREDIENT_PAGE_SIZE // expose as non-const for template
const ingredientPage = ref(1)

const ingredientTotalPages = computed(() => Math.max(1, Math.ceil(ingredientTotal.value / INGREDIENT_PAGE_SIZE)))

// Rows on the current server page, grouped by allergen (A–Z).
const pagedGroupedIngredients = computed(() => {
	const groups: Record<string, MappingRow[]> = {}
	for (const ing of ingredientMappings.value) {
		if (!groups[ing.allergen_name]) groups[ing.allergen_name] = []
		groups[ing.allergen_name].push(ing)
	}
	return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b)).map(([allergen, items]) => ({ allergen, items }))
})

function formatDate(iso?: string): string {
	if (!iso) return '—'
	const d = new Date(iso)
	return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-CA')
}

// Title-case fallback for a simplified term that still equals the raw term so
// the Simplified Consumer Term column is never empty or showing a placeholder.
function displaySimplified(scientificTerm: string, simplifiedTerm: string): string {
	if (simplifiedTerm && simplifiedTerm.toLowerCase() !== scientificTerm.toLowerCase()) {
		return simplifiedTerm
	}
	return scientificTerm.replace(/\b\w/g, (c) => c.toUpperCase())
}

// ─── Fetching ─────────────────────────────────────────────────────────────────
/** Full, unpaginated allergen list (dropdowns, product filter). */
async function fetchAllergens(): Promise<void> {
	const data = await apiFetch<AllergenRow[]>('/api/allergen', { isAdmin: true })
	allergens.value = Array.isArray(data) ? data : []
}

// Last-requested params per paginated tab, so watchers can skip duplicate fetches
// (e.g. when switchTab resets search/page and has already fetched explicitly).
let lastAllergenKey = ''
let lastMappingKey = ''
let allergenReqSeq = 0
let mappingReqSeq = 0

const allergenKey = (): string => `${allergenPage.value}|${searchQuery.value.trim()}`
const mappingKey = (): string =>
	`${ingredientPage.value}|${searchQuery.value.trim()}|${ingredientAllergenFilter.value}`

/** Fetch the current page of the Allergen Dictionary (server-side paginated). */
async function fetchAllergenPage(): Promise<void> {
	lastAllergenKey = allergenKey()
	const seq = ++allergenReqSeq
	const params = new URLSearchParams({
		page: String(allergenPage.value),
		pageSize: String(ALLERGEN_PAGE_SIZE),
	})
	const q = searchQuery.value.trim()
	if (q) params.set('search', q)
	const data = await apiFetch<{ allergens: AllergenRow[]; pagination: PaginationInfo }>(
		`/api/allergen?${params.toString()}`,
		{ isAdmin: true },
	)
	if (seq !== allergenReqSeq) return // a newer request superseded this one
	const total = data.pagination?.total ?? 0
	allergenTotal.value = total
	// Current page vanished (e.g. last row deleted): step back and refetch.
	if ((data.allergens ?? []).length === 0 && allergenPage.value > 1 && total > 0) {
		allergenPage.value = Math.min(allergenPage.value - 1, Math.ceil(total / ALLERGEN_PAGE_SIZE))
		return fetchAllergenPage()
	}
	allergenRows.value = data.allergens ?? []
}

async function fetchHalalLogos(): Promise<void> {
	const data = await apiFetch<{ halalLogo: CertifierRow[]; halalLogoCount?: number }>('/api/halal_logo?take=100&skip=0', { isAdmin: true })
	halalLogos.value = data.halalLogo ?? []
	halalTotal.value = data.halalLogoCount ?? halalLogos.value.length
}

/** Fetch the current page of Ingredient Mappings (server-side paginated). */
async function fetchMappings(): Promise<void> {
	lastMappingKey = mappingKey()
	const seq = ++mappingReqSeq
	const params = new URLSearchParams({
		page: String(ingredientPage.value),
		pageSize: String(INGREDIENT_PAGE_SIZE),
	})
	const q = searchQuery.value.trim()
	if (q) params.set('search', q)
	if (ingredientAllergenFilter.value !== 'all') params.set('allergen_id', String(ingredientAllergenFilter.value))
	const data = await apiFetch<{ ingredient_mappings: MappingRow[]; pagination: PaginationInfo }>(
		`/api/ingredient_mapping?${params.toString()}`,
		{ isAdmin: true },
	)
	if (seq !== mappingReqSeq) return
	const total = data.pagination?.total ?? 0
	ingredientTotal.value = total
	if ((data.ingredient_mappings ?? []).length === 0 && ingredientPage.value > 1 && total > 0) {
		ingredientPage.value = Math.min(ingredientPage.value - 1, Math.ceil(total / INGREDIENT_PAGE_SIZE))
		return fetchMappings()
	}
	ingredientMappings.value = data.ingredient_mappings ?? []
}

/** Fetch a page of Products tab rows from the existing admin/products endpoint. */
async function fetchProducts(opts: { resetPage?: boolean; highlightId?: number | null } = {}): Promise<void> {
	if (opts.resetPage) productPage.value = 1
	productIsLoading.value = true
	productError.value = null
	try {
		const params = new URLSearchParams({
			pantry_only: 'true',
			sort: productSort.value,
			page: String(productPage.value),
			limit: String(PRODUCT_PAGE_SIZE),
		})
		if (productSearch.value.trim()) params.set('search', productSearch.value.trim())
		if (productCategoryFilter.value && productCategoryFilter.value !== 'all') {
			params.set('category_filter', productCategoryFilter.value)
		}
		// Ask the API which page the highlighted product lives on (first load only).
		const hid = opts.highlightId ?? null
		if (hid != null) params.set('highlight_id', String(hid))

		const data = await apiFetch<{
			success: boolean
			products: ProductCatalogRow[]
			total_filtered: number
			total: number
			page: number
			limit: number
			highlight_page: number | null
		}>(`/api/admin/products?${params.toString()}`, { isAdmin: true })

		productRows.value = data.products ?? []
		productTotalFiltered.value = data.total_filtered ?? 0
		productTotal.value = data.total ?? 0

		// If the API told us the highlight lives on a different page, refetch that page.
		if (hid != null && data.highlight_page != null && data.highlight_page !== productPage.value) {
			productPage.value = data.highlight_page
			// Re-fetch on the correct page, carrying the highlightId so scroll+highlight still fires.
			await fetchProducts({ highlightId: hid })
			return
		}

		// Scroll + highlight after the DOM has updated.
		if (hid != null) {
			// Set the highlight ref immediately so Vue applies the class on the
			// same render that paints the new rows. Use nextTick only for the
			// scroll — by that point the <tr> ref is guaranteed to be in the DOM.
			productHighlightId.value = hid
			if (productHighlightTimer) clearTimeout(productHighlightTimer)
			productHighlightTimer = setTimeout(() => {
				productHighlightId.value = null
			}, 3500)
			nextTick(() => {
				const el = productRowRefs.value[hid]
				if (el && typeof el.scrollIntoView === 'function') {
					el.scrollIntoView({ behavior: 'smooth', block: 'center' })
				}
			})
		}
	} catch (err) {
		productError.value = err instanceof ApiError ? err.message : 'Failed to load product catalog.'
	} finally {
		productIsLoading.value = false
	}
}

/**
 * Load all four tab badges in parallel (cheap one-row requests). Failures are
 * ignored per-tab so one bad endpoint never blocks the others. `skip` omits the
 * tab whose own fetch is already updating its total.
 */
async function fetchTabCounts(skip: TabType | null = null): Promise<void> {
	const quiet = (p: Promise<void>) => p.catch(() => undefined)
	const jobs: Promise<void>[] = []
	if (skip !== 'allergen') {
		jobs.push(quiet(apiFetch<{ pagination: PaginationInfo }>('/api/allergen?page=1&pageSize=1', { isAdmin: true })
			.then((d) => { allergenTotal.value = d.pagination?.total ?? allergenTotal.value })))
	}
	if (skip !== 'halal') {
		jobs.push(quiet(apiFetch<{ halalLogoCount?: number }>('/api/halal_logo?take=1&skip=0', { isAdmin: true })
			.then((d) => { halalTotal.value = d.halalLogoCount ?? halalTotal.value })))
	}
	if (skip !== 'ingredient') {
		jobs.push(quiet(apiFetch<{ pagination: PaginationInfo }>('/api/ingredient_mapping?page=1&pageSize=1', { isAdmin: true })
			.then((d) => { ingredientTotal.value = d.pagination?.total ?? ingredientTotal.value })))
	}
	if (skip !== 'products') {
		jobs.push(quiet(
			apiFetch<{ total: number }>('/api/admin/products?pantry_only=true&limit=1&page=1', { isAdmin: true })
				.then((d) => { productTotal.value = d.total ?? productTotal.value }),
		))
	}
	await Promise.all(jobs)
}

async function fetchTabContent(tab: TabType): Promise<void> {
	isLoading.value = true
	errorMessage.value = null
	try {
		if (tab === 'allergen') {
			await fetchAllergenPage()
			if (allergens.value.length === 0) await fetchAllergens()
		} else if (tab === 'halal') {
			await fetchHalalLogos()
		} else if (tab === 'ingredient') {
			// The ingredient form + filter need the full allergen list for the dropdown.
			await Promise.all([
				fetchMappings(),
				allergens.value.length ? Promise.resolve() : fetchAllergens(),
			])
		}
		// 'products' is handled by fetchProducts() directly — not routed through here.
	} catch (err) {
		errorMessage.value = err instanceof ApiError ? err.message : 'Failed to fetch records from the knowledge base.'
	} finally {
		isLoading.value = false
	}
}

// ─── Debounced search / page / filter handling for server-paginated tabs ─────
let searchTimer: ReturnType<typeof setTimeout> | null = null

function refetchActivePaginated(): void {
	if (activeTab.value === 'allergen') {
		if (allergenKey() === lastAllergenKey) return
		void fetchTabContent('allergen')
	} else if (activeTab.value === 'ingredient') {
		if (mappingKey() === lastMappingKey) return
		void fetchTabContent('ingredient')
	}
}

// Search: debounce 300ms, then jump back to page 1.
watch(searchQuery, () => {
	if (activeTab.value !== 'allergen' && activeTab.value !== 'ingredient') return
	if (searchTimer) clearTimeout(searchTimer)
	searchTimer = setTimeout(() => {
		if (activeTab.value === 'allergen') allergenPage.value = 1
		else ingredientPage.value = 1
		refetchActivePaginated()
	}, 300)
})
// Mapping allergen filter: immediate, reset to page 1.
watch(ingredientAllergenFilter, () => {
	if (activeTab.value !== 'ingredient') return
	ingredientPage.value = 1
	refetchActivePaginated()
})
watch(allergenPage, () => {
	if (activeTab.value === 'allergen') refetchActivePaginated()
})
watch(ingredientPage, () => {
	if (activeTab.value === 'ingredient') refetchActivePaginated()
})

// ─── Products tab watchers ────────────────────────────────────────────────────
watch(productSearch, () => {
	if (activeTab.value !== 'products') return
	if (productSearchTimer) clearTimeout(productSearchTimer)
	productSearchTimer = setTimeout(() => {
		void fetchProducts({ resetPage: true })
	}, 300)
})
watch(productCategoryFilter, () => {
	if (activeTab.value !== 'products') return
	void fetchProducts({ resetPage: true })
})
watch(productSort, () => {
	if (activeTab.value !== 'products') return
	void fetchProducts({ resetPage: true })
})
watch(productPage, () => {
	if (activeTab.value !== 'products') return
	void fetchProducts()
})

function switchTab(tab: TabType): void {
	if (searchTimer) clearTimeout(searchTimer)
	activeTab.value = tab
	searchQuery.value = ''
	ingredientAllergenFilter.value = 'all'
	allergenPage.value = 1
	ingredientPage.value = 1
	if (tab === 'products') {
		productSearch.value = ''
		productCategoryFilter.value = 'all'
		productPage.value = 1
		void fetchProducts()
	} else {
		fetchTabContent(tab)
	}
}

// ─── Modal open/close ─────────────────────────────────────────────────────────
function openCreateModal(): void {
	modalMode.value = 'create'
	editingId.value = null
	modalError.value = null
	if (activeTab.value === 'allergen') {
		// Allergen create uses the dedicated AddAllergenModal component.
		showAddAllergen.value = true
		return
	} else if (activeTab.value === 'halal') {
		form.value = {
			certifier: '',
			full_name: '',
			image_path: '',
			source_url: '',
			is_accredited: false,
			country: '',
			direct_logo_url: '',
		}
	} else {
		form.value = { scientific_term: '', simplified_term: '', allergen_id: undefined }
	}
	aliasError.value = null
	baselineSnapshot.value = snapshotOf(form.value, aliasTags.value)
	showDiscardConfirm.value = false
	modalOpen.value = true
}

function openEditModal(item: any): void {
	modalMode.value = 'edit'
	editingId.value = item.id
	modalError.value = null
	if (activeTab.value === 'allergen') {
		form.value = { name: item.name, scientific_name: item.scientific_name }
		const loaded: string[] = Array.isArray(item.aliases)
			? item.aliases
			: Array.isArray(item.mappings)
				? item.mappings.map((m: AllergenMapping) => m.scientific_term)
				: []
		aliasTags.value = [...loaded]
		aliasOriginal.value = [...loaded]
		aliasInput.value = ''
		aliasError.value = null
	} else if (activeTab.value === 'halal') {
		form.value = {
			certifier: item.certifier,
			full_name: item.full_name,
			image_path: item.image_path,
			source_url: item.source_url,
			is_accredited: item.is_accredited,
			country: item.country ?? '',
			direct_logo_url: /\.(png|jpg|jpeg|webp|svg|gif)(\?.*)?$/i.test(item.source_url ?? '') ? (item.source_url ?? '') : '',
		}
	} else {
		form.value = { scientific_term: item.scientific_term, simplified_term: item.simplified_term, allergen_id: item.allergen_id }
	}
	baselineSnapshot.value = snapshotOf(form.value, aliasTags.value)
	showDiscardConfirm.value = false
	modalOpen.value = true
}

function closeModal(): void {
	if (saving.value) return
	modalOpen.value = false
	modalError.value = null
	aliasError.value = null
}

/**
 * Guarded close entry point for Cancel / × / backdrop. Prompts for confirmation
 * when there are unsaved edits; closes immediately when clean.
 */
function requestClose(): void {
	if (saving.value) return
	if (isDirty.value) {
		showDiscardConfirm.value = true
		return
	}
	closeModal()
}

function onKeepEditing(): void {
	showDiscardConfirm.value = false
}

function onDiscard(): void {
	showDiscardConfirm.value = false
	closeModal()
}

const discardLabel = computed(() => (modalMode.value === 'create' ? 'Discard Item' : 'Discard Changes'))

// ─── Save (create or edit) ─────────────────────────────────────────────────────
/** Friendly client-side required-field check; returns a message or null when valid. */
function validateForm(): string | null {
	const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
	if (activeTab.value === 'allergen') {
		const name = text(form.value.name)
		if (!name) return 'Allergen name is required.'
		if (name.length > 50) return 'Allergen name must be 50 characters or fewer.'
		if (!ALLERGEN_NAME_RE.test(name)) return 'Allergen name may only contain letters, spaces, and hyphens.'
		// Validate any alias currently staged in the input field but not yet committed.
		if (aliasInput.value.trim()) {
			const staged = aliasInput.value.trim()
			if (staged.length > 50) return `Alias "${staged}" exceeds the 50-character limit.`
			if (!ALIAS_RE.test(staged)) return `Alias "${staged}" — only letters, spaces, and hyphens are allowed.`
		}
	} else if (activeTab.value === 'halal') {
		if (!text(form.value.certifier)) return 'Certifier code is required.'
	} else if (activeTab.value === 'ingredient') {
		const sciTerm = text(form.value.scientific_term)
		if (!sciTerm) return 'Scientific / raw OCR term is required.'
		if (sciTerm.length > 50) return 'Scientific / raw OCR term must be 50 characters or fewer.'
		if (!ALIAS_RE.test(sciTerm)) return 'Scientific / raw OCR term may only contain letters, spaces, and hyphens.'
		const simpTerm = text(form.value.simplified_term)
		if (simpTerm) {
			if (simpTerm.length > 50) return 'Simplified consumer term must be 50 characters or fewer.'
			if (!ALIAS_RE.test(simpTerm)) return 'Simplified consumer term may only contain letters, spaces, and hyphens.'
		}
		const id = Number(form.value.allergen_id)
		if (!form.value.allergen_id || Number.isNaN(id) || id <= 0) return 'Please select an allergen.'
	}
	return null
}

/** Refresh derived data that an allergen change can affect (dropdown list + mapping badge). */
async function refreshAfterAllergenChange(): Promise<void> {
	await Promise.allSettled([
		fetchAllergens(),
		apiFetch<{ pagination: PaginationInfo }>('/api/ingredient_mapping?page=1&pageSize=1', { isAdmin: true })
			.then((d) => { ingredientTotal.value = d.pagination?.total ?? ingredientTotal.value }),
	])
}

async function saveModal(): Promise<void> {
	const validationError = validateForm()
	if (validationError) {
		modalError.value = validationError
		return
	}
	saving.value = true
	modalError.value = null
	try {
		const endpointMap: Record<TabType, string> = {
			allergen: '/api/allergen',
			halal: '/api/halal_logo',
			ingredient: '/api/ingredient_mapping',
			products: '/api/admin/products',
		}
		const endpoint = endpointMap[activeTab.value]
		const payload: Record<string, any> = { ...form.value }
		if (modalMode.value === 'edit' && editingId.value != null) payload.id = editingId.value

		// 1. Save the core record (create or update). Capture the id for new allergens
		//    so we can attach aliases to it immediately after.
		const saved = await apiFetch<any>(endpoint, {
			method: modalMode.value === 'create' ? 'POST' : 'PUT',
			body: payload,
			isAdmin: true,
		})

		// 2. For allergens, reconcile the linked alias/mapping list if it changed
		//    (or always on create when tags were provided).
		if (activeTab.value === 'allergen') {
			const targetId =
				modalMode.value === 'edit'
					? editingId.value
					: (saved?.allergen?.id ?? saved?.id ?? null)

			if (targetId != null && (modalMode.value === 'create' ? aliasTags.value.length > 0 : aliasesChanged())) {
				const res = await apiFetch<{ skipped?: string[] }>('/api/allergen/mappings', {
					method: 'PUT',
					body: { allergen_id: targetId, aliases: aliasTags.value },
					isAdmin: true,
				})
				if (res?.skipped && res.skipped.length) {
					modalError.value = `Saved. These aliases are already mapped to another allergen and were skipped: ${res.skipped.join(', ')}`
					await fetchTabContent(activeTab.value)
					await refreshAfterAllergenChange()
					saving.value = false
					return
				}
			}
		}

		modalOpen.value = false
		await fetchTabContent(activeTab.value)
		if (activeTab.value === 'allergen') await refreshAfterAllergenChange()
	} catch (err) {
		modalError.value = err instanceof ApiError ? err.message : 'Failed to save. Please try again.'
	} finally {
		saving.value = false
	}
}

// ─── Delete ─────────────────────────────────────────────────────────────────
const deleteTargetId = ref<number | null>(null)
const deleting = ref(false)
const showDeleteConfirm = computed(() => deleteTargetId.value !== null)

/** Opens the custom confirmation modal for the given record id. */
function removeItem(id: number): void {
	deleteTargetId.value = id
}

function cancelDelete(): void {
	if (deleting.value) return
	deleteTargetId.value = null
}

async function confirmDelete(): Promise<void> {
	if (deleteTargetId.value === null) return
	const id = deleteTargetId.value
	const endpointMap: Record<TabType, string> = {
		allergen: '/api/allergen',
		halal: '/api/halal_logo',
		ingredient: '/api/ingredient_mapping',
		products: '/api/admin/products',
	}
	deleting.value = true
	try {
		await apiFetch(`${endpointMap[activeTab.value]}?id=${id}`, { method: 'DELETE', isAdmin: true })
		deleteTargetId.value = null
		await fetchTabContent(activeTab.value)
		if (activeTab.value === 'allergen') await refreshAfterAllergenChange()
	} catch (err) {
		errorMessage.value = err instanceof ApiError ? err.message : 'Failed to delete record.'
		deleteTargetId.value = null
	} finally {
		deleting.value = false
	}
}

const route = useRoute()

onMounted(() => {
	const tabParam = route.query.tab as string | undefined
	let initial: TabType = 'allergen'
	if (tabParam === 'halal') {
		initial = 'halal'
		switchTab('halal')
	} else if (tabParam === 'products') {
		initial = 'products'
		activeTab.value = 'products'
		const hid = route.query.highlight ? parseInt(String(route.query.highlight), 10) : null
		void fetchProducts({ highlightId: !hid || isNaN(hid) ? null : hid })
	} else {
		fetchTabContent('allergen')
	}
	// Fill every other tab badge in parallel without blocking the active tab.
	void fetchTabCounts(initial)
	// Full allergen list for dropdowns (the allergen tab loads it itself when empty).
	if (initial !== 'allergen' && allergens.value.length === 0) void fetchAllergens().catch(() => undefined)
	// Load the dynamic category list for the Products tab dropdown.
	void fetchCategoryList()
})
</script>

<style scoped>
.manage-product-data {
	--space-1: 4px;
	--space-2: 8px;
	--space-3: 12px;
	--space-4: 16px;
	--space-5: 24px;
	--space-6: 32px;
	--control-h: 40px;
	padding: 8px 4px 32px 4px;
	background-color: #f8fafc;
	font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
	color: #334155;
}
.page-header { margin-bottom: 0; }
h1 { font-size: 1.4rem; font-weight: 700; margin: 0 0 var(--space-2); color: #0f172a; }
.subtitle { color: #64748b; font-size: 0.88rem; margin: 0 0 var(--space-5); }

.tabs-bar { display: flex; align-items: center; gap: var(--space-3); margin-bottom: var(--space-5); flex-wrap: wrap; }
.tab-button {
	height: var(--control-h);
	display: inline-flex;
	align-items: center;
	gap: var(--space-2);
	padding: 0 var(--space-4);
	border-radius: 12px;
	border: 1px solid #e2e8f0;
	background: #fff;
	color: #334155;
	font-size: 0.88rem;
	font-weight: 600;
	cursor: pointer;
	transition: all 0.15s ease;
	box-shadow: 0 1px 2px rgba(0,0,0,0.02);
	white-space: nowrap;
}
.tab-button:hover { background: #f1f5f9; color: #0f172a; }
.tab-button.active { background: #008744; color: #fff; border-color: #008744; }
.tab-icon { flex-shrink: 0; }

.content-card {
	background: #fff;
	border: 1px solid #e2e8f0;
	border-radius: 16px;
	box-shadow: 0 1px 3px rgba(0,0,0,0.02);
	overflow: hidden;
}
.controls-bar {
	display: flex;
	align-items: center;
	padding: var(--space-4) var(--space-5);
	gap: var(--space-3);
	border-bottom: 1px solid #f1f5f9;
}
.section-title { font-size: 0.92rem; color: #64748b; font-weight: 500; flex-shrink: 0; }
.action-controls { display: flex; align-items: center; gap: var(--space-3); flex: 1; justify-content: flex-end; }
.search-box {
	height: var(--control-h);
	display: flex;
	align-items: center;
	gap: var(--space-2);
	padding: 0 var(--space-3);
	background: #fff;
	border: 1px solid #e2e8f0;
	border-radius: 10px;
	min-width: 200px;
	flex: 1;
	max-width: 320px;
}
.search-icon { color: #94a3b8; flex-shrink: 0; }
.search-box input { border: none; outline: none; flex: 1; font-size: 0.88rem; color: #1e293b; background: transparent; height: 100%; }
.btn-add {
	height: var(--control-h);
	display: inline-flex;
	align-items: center;
	gap: var(--space-2);
	background: #008744;
	color: #fff;
	border: none;
	border-radius: 10px;
	padding: 0 var(--space-4);
	font-size: 0.88rem;
	font-weight: 600;
	cursor: pointer;
	transition: background-color 0.15s ease;
	white-space: nowrap;
	flex-shrink: 0;
}
.btn-add:hover { background: #00753a; }

.table-wrap { overflow-x: auto; }
.data-table { width: 100%; border-collapse: collapse; min-width: 820px; }
th {
	text-align: left;
	padding: var(--space-3) var(--space-5);
	font-size: 0.73rem;
	font-weight: 700;
	color: #64748b;
	background: #fff;
	border-bottom: 1px solid #f1f5f9;
	letter-spacing: 0.05em;
	white-space: nowrap;
}
td {
	padding: var(--space-3) var(--space-5);
	border-bottom: 1px solid #f8fafc;
	font-size: 0.88rem;
	vertical-align: middle;
}
.data-table tbody tr { height: 56px; }
.cell-id { color: #94a3b8; font-weight: 600; font-size: 0.82rem; }
.cell-allergen { font-weight: 600; color: #0f172a; }
.cell-aliases { color: #64748b; max-width: 260px; line-height: 1.35; }
.cell-updated { color: #94a3b8; font-size: 0.82rem; }

.count-chip { display: inline-block; min-width: 24px; text-align: center; background: #eef2ff; color: #4338ca; border-radius: 20px; padding: 2px 10px; font-size: 0.78rem; font-weight: 700; }
.allergen-chip { display: inline-block; background: #f0fdf4; color: #15803d; border-radius: 20px; padding: 3px 12px; font-size: 0.78rem; font-weight: 600; }
.scientific-term { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.82rem; color: #0f172a; font-weight: 600; }
.simplified-term { color: #334155; font-size: 0.86rem; }
.halal-badge { display: inline-block; padding: 3px 10px; border-radius: 12px; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.03em; }
.halal-badge.halal-ok { background: #dcfce7; color: #15803d; }
.halal-badge.halal-no { background: #fee2e2; color: #b91c1c; }
.halal-badge.halal-doubt { background: #fef3c7; color: #b45309; }

.actions-row { display: flex; align-items: center; gap: 8px; }
.btn-edit { display: inline-flex; align-items: center; gap: 6px; background: #fff; border: 1px solid #e2e8f0; color: #1e293b; border-radius: 20px; padding: 6px 14px; font-size: 0.8rem; font-weight: 600; cursor: pointer; transition: background-color 0.15s ease; white-space: nowrap; }
.btn-edit:hover { background: #f8fafc; }
.btn-delete { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; background: #fff; border: 1px solid #fecaca; color: #ef4444; border-radius: 50%; cursor: pointer; transition: background-color 0.15s ease; }
.btn-delete:hover { background: #fef2f2; }

/* Certifier grid */
.certifier-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; padding: 8px 24px 24px; }
.certifier-card { border: 1px solid #e2e8f0; border-radius: 14px; background: #fff; display: flex; flex-direction: column; overflow: hidden; transition: box-shadow 0.15s ease, border-color 0.15s ease; }
.certifier-card:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.06); border-color: #cbd5e1; }
.certifier-card-top { display: flex; align-items: flex-start; justify-content: space-between; padding: 16px 16px 0; }
.certifier-logo { width: 56px; height: 56px; border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: center; overflow: hidden; flex-shrink: 0; }
.certifier-logo-img { width: 100%; height: 100%; object-fit: contain; }
.certifier-logo-fallback { font-size: 1.8rem; }
.status-badge { padding: 4px 10px; border-radius: 20px; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.02em; white-space: nowrap; }
.status-badge.status-active { background: #dcfce7; color: #15803d; }
.status-badge.status-review { background: #fef9c3; color: #a16207; }
.certifier-body { padding: 14px 16px 8px; flex: 1; }
.certifier-name { font-size: 1rem; font-weight: 700; margin: 0 0 2px; color: #0f172a; }
.certifier-fullname { font-size: 0.78rem; color: #64748b; margin: 0 0 10px; line-height: 1.35; }
.certifier-source { display: inline-flex; align-items: center; gap: 4px; font-size: 0.74rem; color: #2563eb; text-decoration: none; font-weight: 500; }
.certifier-source:hover { text-decoration: underline; }
.certifier-actions { display: flex; gap: 6px; padding: 12px 16px 16px; border-top: 1px solid #f1f5f9; margin-top: 8px; }
.cert-btn { flex: 1; border-radius: 8px; padding: 7px 0; font-size: 0.78rem; font-weight: 600; cursor: pointer; border: 1px solid transparent; transition: background 0.12s, border-color 0.12s; }
.cert-btn-edit { background: #fff; border-color: #e2e8f0; color: #334155; }
.cert-btn-edit:hover { background: #f8fafc; }
.cert-btn-review { background: #f0fdf4; border-color: #bbf7d0; color: #16a34a; }
.cert-btn-review:hover { background: #dcfce7; }
.cert-btn-delete { background: #fff; border-color: #fecaca; color: #dc2626; }
.cert-btn-delete:hover { background: #fef2f2; }
.cert-btn-primary { background: #008744; border-color: #008744; color: #fff; }
.cert-btn-primary:hover { background: #00733a; }
.cert-btn-danger { background: #fff; border-color: #fecaca; color: #dc2626; }
.cert-btn-danger:hover { background: #fef2f2; }
html.ion-palette-dark .cert-btn-delete { background: rgba(220, 38, 38, 0.12); border-color: #991b1b; color: #f87171; }
html.ion-palette-dark .cert-btn-delete:hover { background: rgba(220, 38, 38, 0.2); }
.cert-btn-reactivate { background: #f0fdf4; border-color: #bbf7d0; color: #16a34a; }
.cert-btn-reactivate:hover { background: #dcfce7; }
.cert-btn:disabled { opacity: 0.55; cursor: not-allowed; }

/* Feature C — halal lifecycle */
.halal-header-card {
	margin: var(--space-5) var(--space-5) var(--space-4);
	padding: var(--space-4) 18px;
	background: #f8fafc;
	border: 1px solid #e2e8f0;
	border-radius: 12px;
}
.halal-header-inner {
	display: flex;
	align-items: center;
	gap: var(--space-4);
	flex-wrap: wrap;
}
.halal-header-text {
	flex: 1;
	min-width: 240px;
}
.halal-header-actions {
	display: flex;
	align-items: center;
	gap: var(--space-3);
	flex-shrink: 0;
}
.halal-header-title { font-size: 0.98rem; font-weight: 700; margin: 0 0 4px; color: #0f172a; }
.halal-header-desc { margin: 0; font-size: 0.82rem; color: #64748b; line-height: 1.5; }
.overdue-banner {
	background: #fffbeb;
	border: 1px solid #fde68a;
	border-radius: 8px;
	padding: var(--space-3) var(--space-4);
	margin: 0 var(--space-5) var(--space-4);
	font-size: 0.84rem;
	color: #92400e;
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: var(--space-2);
}
.overdue-banner-pending { flex-basis: 100%; }
.overdue-banner-btn { margin-left: auto; background: #d97706; border: none; color: #fff; border-radius: 7px; padding: 6px 12px; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
.overdue-banner-btn:hover { background: #b45309; }
.certifier-card--inactive { opacity: 0.65; filter: grayscale(0.4); }
.certifier-card--highlight { box-shadow: 0 0 0 2px #16a34a; border-color: #16a34a; }
.status-badge.status-inactive { background: #f1f5f9; color: #64748b; }
.country-tag { display: inline-block; margin-left: 6px; padding: 2px 8px; border-radius: 9999px; background: #eef2ff; color: #4338ca; font-size: 0.66rem; font-weight: 700; vertical-align: middle; }
.certifier-status-line { margin: 8px 0 6px; }
.check-chip { display: inline-block; padding: 3px 10px; border-radius: 9999px; font-size: 0.7rem; font-weight: 700; }
.check-chip--ok { background: #dcfce7; color: #15803d; }
.check-chip--overdue { background: #fee2e2; color: #b91c1c; }
.check-chip--pending { background: #fef3c7; color: #92400e; }
.certifier-matched { font-size: 0.78rem; color: #64748b; margin: 0 0 6px; }
.rescrape-error { margin: 8px 0 0; font-size: 0.76rem; color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 8px 10px; line-height: 1.5; }
.rescrape-retry { background: none; border: none; color: #b91c1c; font-weight: 700; text-decoration: underline; cursor: pointer; padding: 0; margin: 0 6px; font-size: 0.76rem; }
.rescrape-error-hint { color: #92400e; }
.compare-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.compare-tile { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.compare-tile-label { font-size: 0.78rem; font-weight: 700; color: #334155; }
.compare-tile-sub { font-size: 0.72rem; color: #64748b; }
.compare-img-wrap { width: 100%; height: 140px; display: flex; align-items: center; justify-content: center; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; }
.compare-img { max-width: 100%; max-height: 100%; object-fit: contain; }
.compare-note { margin: 14px 0 0; font-size: 0.78rem; color: #64748b; line-height: 1.5; }
.cert-btn-primary-solid { background: #008744 !important; border-color: #008744 !important; color: #fff !important; }
.cert-btn-danger-solid { background: #dc2626 !important; border-color: #dc2626 !important; color: #fff !important; }

/* Tab count badge */
.tab-count-badge {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-width: 20px;
	height: 18px;
	padding: 0 5px;
	background: rgba(0,0,0,0.08);
	border-radius: 9999px;
	font-size: 0.68rem;
	font-weight: 700;
	line-height: 1;
	flex-shrink: 0;
}
.tab-button.active .tab-count-badge {
	background: rgba(255,255,255,0.25);
	color: #fff;
}

/* Ingredient Mappings controls row */
.ingredient-controls-row {
	display: flex;
	align-items: center;
	gap: var(--space-3);
	padding: var(--space-4) var(--space-5);
	flex-wrap: wrap;
	border-bottom: 1px solid #f1f5f9;
}
.allergen-dropdown-select {
	height: var(--control-h);
	padding: 0 var(--space-3);
	border: 1px solid #e2e8f0;
	border-radius: 8px;
	font-size: 0.88rem;
	color: #334155;
	background: #fff;
	cursor: pointer;
	min-width: 160px;
}
.ingredient-count-label { font-size: 0.78rem; color: #94a3b8; white-space: nowrap; margin-left: auto; }

/* Allergen group header */
.allergen-group-header {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: var(--space-3) var(--space-5);
	background: #f8fafc;
	border-top: 1px solid #f1f5f9;
}
.allergen-group-header:first-child { border-top: none; }
.group-count { font-size: 0.74rem; color: #94a3b8; font-weight: 500; }
.ingredient-group-table td {
	padding: var(--space-3) var(--space-5);
}
.ingredient-group-table th { padding: var(--space-3) var(--space-5) var(--space-3); background: #f8fafc; }
.ingredient-group-table { margin-bottom: var(--space-2); }

/* Pagination (Allergen Dictionary) */
.pagination-bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	padding: 16px 24px;
	border-top: 1px solid #f1f5f9;
	flex-wrap: wrap;
}
.pagination-count {
	font-size: 0.8rem;
	color: #94a3b8;
	font-weight: 500;
}
.pagination-controls {
	display: flex;
	align-items: center;
	gap: 6px;
	flex-wrap: wrap;
}
.page-num,
.page-nav {
	min-width: 34px;
	height: 34px;
	padding: 0 10px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	border: 1px solid #e2e8f0;
	background: #ffffff;
	color: #334155;
	border-radius: 8px;
	font-size: 0.85rem;
	font-weight: 600;
	cursor: pointer;
	transition: background 0.12s, border-color 0.12s, color 0.12s;
}
.page-num:hover:not(.active),
.page-nav:hover:not(:disabled) {
	background: #f1f5f9;
	border-color: #cbd5e1;
}
.page-num.active {
	background: #008744;
	border-color: #008744;
	color: #ffffff;
	cursor: default;
}
.page-nav:disabled {
	opacity: 0.45;
	cursor: not-allowed;
}
.page-ellipsis {
	min-width: 24px;
	text-align: center;
	color: #94a3b8;
	font-weight: 600;
	user-select: none;
}

.card-footer-notice { padding: 16px 24px; background-color: #f8fafc; border-top: 1px solid #f1f5f9; font-size: 0.82rem; color: #94a3b8; }
.state-message, .empty-note { padding: 32px; text-align: center; color: #64748b; font-size: 0.9rem; }

/* Modal */
.modal-overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.45); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 24px; }
.modal { background: #fff; border-radius: 16px; box-shadow: 0 20px 60px rgba(0,0,0,0.18); width: 100%; max-width: 480px; max-height: 88vh; overflow-y: auto; display: flex; flex-direction: column; }
.modal-header { display: flex; align-items: center; justify-content: space-between; padding: 20px 24px 16px; border-bottom: 1px solid #f1f5f9; }
.modal-title { font-size: 1.05rem; font-weight: 700; margin: 0; color: #0f172a; }
.modal-close { background: none; border: none; color: #94a3b8; cursor: pointer; padding: 4px; border-radius: 6px; transition: color 0.12s, background 0.12s; }
.modal-close:hover { color: #334155; background: #f1f5f9; }
.modal-body { padding: 20px 24px; display: flex; flex-direction: column; gap: 16px; }
.field { display: flex; flex-direction: column; gap: 6px; }
.field-label { font-size: 0.8rem; font-weight: 600; color: #475569; }
.field-input { border: 1px solid #cbd5e1; border-radius: 8px; padding: 9px 12px; font-size: 0.88rem; color: #1e293b; outline: none; font-family: inherit; transition: border-color 0.12s; background: #fff; }
.field-input:focus { border-color: #008744; }
.field-check { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; color: #334155; cursor: pointer; }
.field-hint { font-size: 0.72rem; color: #94a3b8; margin-top: 2px; }
.tag-input { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; min-height: 42px; cursor: text; background: #fff; transition: border-color 0.12s; }
.tag-input:focus-within { border-color: #008744; }
.tag-chip { display: inline-flex; align-items: center; gap: 5px; background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; border-radius: 20px; padding: 3px 6px 3px 10px; font-size: 0.78rem; font-weight: 500; }
.tag-remove { display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; border: none; background: rgba(21,128,61,0.12); color: #15803d; border-radius: 50%; cursor: pointer; padding: 0; transition: background 0.12s; }
.tag-remove:hover { background: rgba(21,128,61,0.28); }
.tag-field { flex: 1; min-width: 120px; border: none; outline: none; font-size: 0.85rem; color: #1e293b; background: transparent; padding: 2px 0; font-family: inherit; }
.modal-error { margin: 0; padding: 10px 14px; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; color: #dc2626; font-size: 0.82rem; }
.modal-footer { display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding: 16px 24px; border-top: 1px solid #f1f5f9; }
.btn-modal-cancel { background: transparent; border: 1px solid #e2e8f0; color: #64748b; padding: 8px 18px; border-radius: 8px; font-size: 0.85rem; cursor: pointer; transition: background 0.12s; }
.btn-modal-cancel:hover:not(:disabled) { background: #f8fafc; }
.btn-modal-cancel:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-modal-save { background: #008744; color: #fff; border: none; padding: 8px 20px; border-radius: 8px; font-size: 0.85rem; font-weight: 600; cursor: pointer; transition: background 0.12s; }
.btn-modal-save:hover:not(:disabled) { background: #00753a; }
.btn-modal-save:disabled { opacity: 0.5; cursor: not-allowed; }

.merge-copy{margin:0;font-size:0.88rem;color:#334155;line-height:1.5;}
.product-toast{position:fixed;bottom:28px;left:50%;transform:translateX(-50%);background:#111827;color:#fff;padding:12px 24px;border-radius:9999px;font-size:0.875rem;font-weight:500;z-index:10000;box-shadow:0 8px 30px rgba(0,0,0,0.2);}

/* ── Group A2: Error banner ── */
.admin-error-banner { display:flex; align-items:center; gap:10px; padding:14px 18px; margin:16px 24px; background:#fef2f2; border:1px solid #fecaca; border-radius:10px; font-size:0.85rem; color:#b91c1c; }
.admin-error-banner svg { flex-shrink:0; color:#dc2626; }
.admin-error-banner span { flex:1; }
.admin-error-retry { border:1px solid #fca5a5; background:#fff; border-radius:6px; padding:5px 14px; font-size:0.78rem; font-weight:600; color:#dc2626; cursor:pointer; flex-shrink:0; }
.admin-error-retry:hover { background:#fef2f2; }

/* ── Group B1: Halal skeleton ── */
.certifier-sk-card { border:1px solid #e2e8f0; border-radius:14px; padding:16px; display:flex; flex-direction:column; gap:8px; min-height:180px; }
.certifier-sk-logo { width:56px; height:56px; border-radius:12px; margin-bottom:8px; }
.certifier-sk-line { height:12px; border-radius:6px; }

/* ── Skeleton cell ── */
.sk-cell { border-radius:6px; display:block; }

/* ── Shimmer ── */
.shimmer {
	background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 37%, #f0f0f0 63%);
	background-size: 400% 100%;
	animation: shimmer 1.4s ease infinite;
}
@keyframes shimmer {
	0% { background-position: 100% 0; }
	100% { background-position: -100% 0; }
}

/* ── Interactive state focus rings ── */
.tab-button:focus-visible { outline: 2px solid #008744; outline-offset: 2px; }
.filter-chip:focus-visible { outline: 2px solid #008744; outline-offset: 2px; }
.filter-chip:hover { background: #f0fdf4; border-color: #16a34a; color: #15803d; }

@media (max-width: 1100px) {
	.ingredient-controls-row { flex-wrap: wrap; }
	.ingredient-controls-row .search-box { flex: 1 1 200px; }
}
</style>

<style scoped>
/* ── Allergen skeleton rows ── */
.allergen-sk-row td { padding: 12px 24px; border-bottom: 1px solid #f8fafc; }

/* ── Ingredient Mappings skeleton ── */
.im-skeleton { padding: 0; }
.im-sk-group { margin-bottom: 16px; }
.im-sk-group-header { height: 40px; border-radius: 0; margin-bottom: 2px; }
.im-sk-row { height: 48px; border-bottom: 1px solid #f1f5f9; }

/* ════════════════════════════════════════════════
   Products Tab
   ════════════════════════════════════════════════ */

/* Toolbar */
.products-controls-bar {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 14px 24px;
	border-bottom: 1px solid #f1f5f9;
	flex-wrap: wrap;
}
.products-controls-right {
	display: flex;
	align-items: center;
	gap: 8px;
	flex: 1;
	justify-content: flex-end;
	flex-wrap: wrap;
}
.products-select {
	height: 40px;
	padding: 0 12px;
	border: 1px solid #e2e8f0;
	border-radius: 8px;
	font-size: 0.85rem;
	color: #334155;
	background: #fff;
	cursor: pointer;
	white-space: nowrap;
	flex-shrink: 0;
}
.btn-manage-categories {
	height: 40px;
	display: inline-flex;
	align-items: center;
	padding: 0 16px;
	border: 1.5px solid #008744;
	background: #fff;
	color: #008744;
	border-radius: 10px;
	font-size: 0.85rem;
	font-weight: 600;
	cursor: pointer;
	white-space: nowrap;
	flex-shrink: 0;
	transition: background 0.12s, color 0.12s;
}
.btn-manage-categories:hover { background: #f0fdf4; }

/* Table layout */
.products-table { min-width: 700px; }
.products-table th { white-space: nowrap; }

/* Product name + meta cell */
.product-cell-name { vertical-align: middle; }
.product-name-line {
	display: flex;
	align-items: center;
	gap: 10px;
	margin-bottom: 5px;
}
.product-thumb-wrap {
	width: 36px;
	height: 36px;
	border-radius: 8px;
	border: 1px solid #e2e8f0;
	background: #f8fafc;
	flex-shrink: 0;
	overflow: hidden;
	display: flex;
	align-items: center;
	justify-content: center;
}
.product-thumb-placeholder { background: #f1f5f9; }
.product-thumb { width: 100%; height: 100%; object-fit: contain; }
.product-thumb--clickable, .certifier-logo--clickable {
	cursor: zoom-in;
	padding: 0;
	transition: border-color 0.15s, box-shadow 0.15s;
}
.product-thumb--clickable:hover, .certifier-logo--clickable:hover {
	border-color: #008744;
	box-shadow: 0 0 0 3px rgba(0, 135, 68, 0.12);
}
.product-name-text { font-weight: 600; color: #0f172a; font-size: 0.9rem; }
.product-meta-line {
	display: flex;
	align-items: center;
	gap: 8px;
	padding-left: 46px; /* aligns under text, past the thumb */
}
.product-allergens { font-size: 0.75rem; color: #64748b; }
.product-allergens--none { color: #94a3b8; font-style: italic; }
.product-cell-usage { font-size: 0.88rem; color: #334155; white-space: nowrap; }

/* Category pill — base */
.category-pill {
	display: inline-block;
	padding: 3px 11px;
	border-radius: 9999px;
	font-size: 0.75rem;
	font-weight: 600;
	white-space: nowrap;
	/* default (Uncategorized / fallback) */
	background: #f1f5f9;
	color: #475569;
}
/* Per-category colour tokens — keyed to the CSS class generated in template */
.cat--canned-goods        { background: #cffafe; color: #0e7490; }
.cat--instant-noodles     { background: #fef3c7; color: #b45309; }
.cat--condiments---sauces { background: #ffedd5; color: #c2410c; }
.cat--dairy               { background: #fef9c3; color: #a16207; }
.cat--snacks              { background: #ede9fe; color: #7c3aed; }
.cat--beverages           { background: #dbeafe; color: #1d4ed8; }
.cat--grains              { background: #dcfce7; color: #15803d; }
.cat--uncategorized       { background: #f1f5f9; color: #64748b; }

/* Green highlight row (deep-link from Ticket 1) */
.product-row--highlight td {
	background: #f0fdf4;
}
.product-row--highlight td:first-child {
	border-left: 3px solid #22c55e;
}

/* Smooth fade-out: the class is removed after 3.5 s, transition carries the fade */
.product-row td { transition: background 1.2s ease; }
.product-row td:first-child { transition: background 1.2s ease, border-left-color 1.2s ease; }

/* Empty state */
.products-empty-cell { padding: 0 !important; border-bottom: none !important; }

/* ── Dark mode: products tab ── */

/* Filter dropdowns + Manage Categories button */
html.ion-palette-dark .products-select,
body.dark .products-select {
	background: #1e293b;
	border-color: #334155;
	color: #e2e8f0;
}

html.ion-palette-dark .btn-manage-categories,
body.dark .btn-manage-categories {
	background: #1e293b;
	border-color: #008744;
	color: #4ade80;
}

html.ion-palette-dark .btn-manage-categories:hover,
body.dark .btn-manage-categories:hover {
	background: #14532d;
	color: #86efac;
}

/* Highlighted row — dark green tint so product name text stays readable */
html.ion-palette-dark .product-row--highlight td,
body.dark .product-row--highlight td {
	background: #14532d;
}

html.ion-palette-dark .product-row--highlight td:first-child,
body.dark .product-row--highlight td:first-child {
	border-left-color: #22c55e;
}

html.ion-palette-dark .product-row--highlight .product-name-text,
body.dark .product-row--highlight .product-name-text {
	color: #ffffff;
}

html.ion-palette-dark .product-row--highlight .product-allergens,
body.dark .product-row--highlight .product-allergens {
	color: #bbf7d0;
}

html.ion-palette-dark .product-row--highlight .cell-id,
body.dark .product-row--highlight .cell-id {
	color: #86efac;
}

html.ion-palette-dark .product-row--highlight .product-cell-usage,
body.dark .product-row--highlight .product-cell-usage {
	color: #d1fae5;
}

/* ── Dark mode: entire data table ── */

html.ion-palette-dark .manage-product-data,
body.dark .manage-product-data { background-color: #0f172a; color: #e2e8f0; }

html.ion-palette-dark .tab-button,
body.dark .tab-button { background: #1e293b; border-color: #334155; color: #94a3b8; }

html.ion-palette-dark .tab-button:hover,
body.dark .tab-button:hover { background: #263548; color: #e2e8f0; }

html.ion-palette-dark .content-card,
body.dark .content-card { background: #1e293b; border-color: #334155; }

html.ion-palette-dark .search-box,
body.dark .search-box { background: #0f172a; border-color: #334155; }

html.ion-palette-dark .search-box input,
body.dark .search-box input { color: #e2e8f0; }

/* Table th / td */
html.ion-palette-dark th,
body.dark th { background: #0f172a; border-bottom-color: #334155; }

html.ion-palette-dark td,
body.dark td { border-bottom-color: #1e293b; }

/* Product name + meta */
html.ion-palette-dark .product-name-text,
body.dark .product-name-text { color: #f1f5f9; }

html.ion-palette-dark .product-cell-usage,
body.dark .product-cell-usage { color: #94a3b8; }

html.ion-palette-dark .product-allergens,
body.dark .product-allergens { color: #64748b; }

/* Allergen dictionary cells */
html.ion-palette-dark .cell-allergen,
body.dark .cell-allergen { color: #f1f5f9; }

html.ion-palette-dark .cell-aliases,
body.dark .cell-aliases { color: #94a3b8; }

html.ion-palette-dark .scientific-term,
body.dark .scientific-term { color: #e2e8f0; }

html.ion-palette-dark .simplified-term,
body.dark .simplified-term { color: #94a3b8; }

html.ion-palette-dark .cell-id,
body.dark .cell-id { color: #64748b; }

/* Action buttons */
html.ion-palette-dark .btn-edit,
body.dark .btn-edit { background: #263548; border-color: #334155; color: #e2e8f0; }

html.ion-palette-dark .btn-edit:hover,
body.dark .btn-edit:hover { background: #334155; }

html.ion-palette-dark .btn-delete,
body.dark .btn-delete { background: #263548; border-color: #7f1d1d; }

/* Allergen group header */
html.ion-palette-dark .allergen-group-header,
body.dark .allergen-group-header { background: #0f172a; border-top-color: #334155; border-bottom-color: #334155; }

html.ion-palette-dark .allergen-chip,
body.dark .allergen-chip { background: #14532d; color: #86efac; }

html.ion-palette-dark .group-count,
body.dark .group-count { color: #64748b; }

/* Ingredient group table */
html.ion-palette-dark .ingredient-group-table th,
body.dark .ingredient-group-table th { background: #0f172a; }

/* Pagination */
html.ion-palette-dark .pagination-bar,
body.dark .pagination-bar { border-top-color: #334155; }

html.ion-palette-dark .page-nav,
body.dark .page-nav { background: #1e293b; border-color: #334155; color: #e2e8f0; }

html.ion-palette-dark .page-nav:hover:not(:disabled),
body.dark .page-nav:hover:not(:disabled) { background: #263548; }

html.ion-palette-dark .card-footer-notice,
body.dark .card-footer-notice { background-color: #0f172a; border-top-color: #334155; }

/* Modal (edit allergen / ingredient mapping) */
html.ion-palette-dark .modal,
body.dark .modal { background: #1e293b; }

html.ion-palette-dark .modal-header,
body.dark .modal-header { border-bottom-color: #334155; }

html.ion-palette-dark .modal-title,
body.dark .modal-title { color: #f1f5f9; }

html.ion-palette-dark .modal-footer,
body.dark .modal-footer { border-top-color: #334155; }

html.ion-palette-dark .field-label,
body.dark .field-label { color: #94a3b8; }

html.ion-palette-dark .field-input,
body.dark .field-input { background: #0f172a; border-color: #334155; color: #f1f5f9; }

html.ion-palette-dark .field-input:focus,
body.dark .field-input:focus { border-color: #008744; }

html.ion-palette-dark .tag-input,
body.dark .tag-input { background: #0f172a; border-color: #334155; }

html.ion-palette-dark .tag-field,
body.dark .tag-field { color: #f1f5f9; }

html.ion-palette-dark .btn-modal-cancel,
body.dark .btn-modal-cancel { border-color: #334155; color: #94a3b8; }

html.ion-palette-dark .btn-modal-cancel:hover:not(:disabled),
body.dark .btn-modal-cancel:hover:not(:disabled) { background: #263548; }
.products-empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 12px;
	padding: 48px 24px;
	color: #94a3b8;
}
.products-empty p { margin: 0; font-size: 0.9rem; color: #64748b; }

/* Skeleton rows */
.product-sk-row td { padding: 14px 24px; border-bottom: 1px solid #f8fafc; vertical-align: middle; }
</style>
