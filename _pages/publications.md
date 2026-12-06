---
layout: page
permalink: /publications/
title: publications
description: Research publications and selected technical work.
nav: true
nav_order: 1
---

<script src="{{ '/assets/js/publication-filter.js' | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<input type="search" id="bibsearch" spellcheck="false" autocomplete="off" class="search bibsearch-form-input" aria-label="Filter publications" placeholder="Type to filter">

<div class="publications">

{% bibliography %}

</div>
