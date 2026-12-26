---
layout: archive
title: "Service"
permalink: /service/
author_profile: true
---

<div class="service" markdown="0">
  {% for group in site.data.service %}
    <section>
      <h2 id="{{ group.title | slugify }}">{{ group.title | escape }}</h2>
      {% if group.journals %}
        <ul class="service__journals">
          {% for journal in group.journals %}
            <li>{{ journal | escape }}</li>
          {% endfor %}
        </ul>
      {% else %}
        <ul>
          {% for entry in group.entries %}
            <li class="service__entry">
              <span class="service__badge">{{ entry.venue | escape }}</span>
              <span class="service__name">
                {{ entry.name | escape }}
                {% if entry.note %}<span class="service__note">{{ entry.note | escape }}</span>{% endif %}
              </span>
              <span class="service__years">{{ entry.years | escape }}</span>
            </li>
          {% endfor %}
        </ul>
      {% endif %}
    </section>
  {% endfor %}
</div>
