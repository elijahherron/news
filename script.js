class NewsTimeline {
  constructor() {
    this.selectedStoryId = null;
    this.timelineVisible = false;
    this.init();
  }

  init() {
    this.bindEvents();
    this.loadInitialStories();
    this.initializeScrolling();
  }

  bindEvents() {
    document.addEventListener('click', (e) => {
      const storyCard = e.target.closest('.story-card');
      const timelineSection = e.target.closest('.timeline-section');
      const timelineItem = e.target.closest('.timeline-item');
      const selectedTimelineItem = document.querySelector('.timeline-item-selected');
      
      if (storyCard) {
        this.handleStoryClick(storyCard);
      } else if (timelineItem) {
        // Handle timeline item clicks (prevent closing)
        return;
      } else if (timelineSection && selectedTimelineItem) {
        // Click in timeline area but not on item - clear selection
        this.clearTimelineSelection();
      } else if (!timelineSection && this.timelineVisible) {
        // Click outside timeline - close it
        this.hideTimeline();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.timelineVisible) {
        const selectedTimelineItem = document.querySelector('.timeline-item-selected');
        if (selectedTimelineItem) {
          this.clearTimelineSelection();
        } else {
          this.hideTimeline();
        }
      }
    });
  }

  async handleStoryClick(storyCard) {
    const storyId = storyCard.getAttribute('data-story-id');
    const storyTitle = storyCard.querySelector('.story-title').textContent;
    const storiesContainer = document.querySelector('.stories-container');
    
    // Remove selection from all cards
    document.querySelectorAll('.story-card').forEach(card => {
      card.classList.remove('selected');
    });
    
    // If clicking the same card that's already selected, close timeline
    if (this.selectedStoryId === storyId && this.timelineVisible) {
      this.hideTimeline();
      return;
    }

    // Select new card and show/update timeline
    storyCard.classList.add('selected');
    storiesContainer.classList.add('has-selection');
    this.selectedStoryId = storyId;
    
    // Position timeline connector based on selected card
    this.positionTimelineConnector(storyCard);
    
    if (this.timelineVisible) {
      // Timeline is already open, just update content
      await this.loadTimelineData(storyTitle, storyId);
    } else {
      // Timeline is closed, show it
      this.showTimeline();
      await this.loadTimelineData(storyTitle, storyId);
    }
  }

  positionTimelineConnector(selectedCard) {
    const connector = document.querySelector('.timeline-connector');
    if (!connector || !selectedCard) return;
    
    const cardRect = selectedCard.getBoundingClientRect();
    const containerRect = document.querySelector('.container').getBoundingClientRect();
    
    // Calculate position relative to the timeline container
    const cardCenterX = cardRect.left + cardRect.width / 2;
    const containerCenterX = containerRect.left + containerRect.width / 2;
    const offsetFromCenter = cardCenterX - containerCenterX;
    
    // Adjust connector position
    connector.style.left = `calc(50% + ${offsetFromCenter}px)`;
  }

  showTimeline() {
    const timeline = document.getElementById('timeline');
    timeline.style.display = 'block';
    this.timelineVisible = true;
    
    setTimeout(() => {
      timeline.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }

  hideTimeline() {
    const timeline = document.getElementById('timeline');
    const storiesContainer = document.querySelector('.stories-container');
    
    // Animate out
    timeline.style.opacity = '0';
    timeline.style.transform = 'translateY(20px)';
    
    setTimeout(() => {
      timeline.style.display = 'none';
      timeline.style.opacity = '';
      timeline.style.transform = '';
    }, 300);
    
    this.timelineVisible = false;
    this.selectedStoryId = null;
    
    // Remove all selections and blur effects
    storiesContainer.classList.remove('has-selection');
    document.querySelectorAll('.story-card').forEach(card => {
      card.classList.remove('selected');
    });
    
    // Clear any timeline item selections
    document.querySelectorAll('.timeline-item').forEach(item => {
      item.classList.remove('timeline-item-selected');
      item.style.filter = '';
      item.style.opacity = '';
      item.style.transform = '';
    });
    
    const timelineContainer = document.querySelector('.timeline-container');
    if (timelineContainer) {
      timelineContainer.classList.remove('timeline-blurred');
    }
  }

  async loadTimelineData(storyTitle, storyId) {
    const timelineItems = document.getElementById('timeline-items');
    timelineItems.innerHTML = '<div class="loading">Loading timeline...</div>';

    try {
      const timelineData = this.getSampleTimelineData(storyId, storyTitle);
      this.renderTimeline(timelineData);
    } catch (error) {
      console.error('Error loading timeline data:', error);
      timelineItems.innerHTML = '<div class="error">Error loading timeline data</div>';
    }
  }

  async fetchRelatedStories(query) {
    const baseUrl = 'https://api.gdeltproject.org/api/v2/doc/doc';
    const params = new URLSearchParams({
      query: `"${query}"`,
      mode: 'artlist',
      format: 'json',
      timespan: '1week',
      maxrecords: 20,
      sort: 'DateDesc'
    });

    const response = await fetch(`${baseUrl}?${params}`);
    if (!response.ok) {
      throw new Error('Failed to fetch data from GDELT');
    }

    const data = await response.json();
    return this.processTimelineData(data);
  }

  processTimelineData(data) {
    if (!data.articles) {
      return [];
    }

    return data.articles.map((article, index) => ({
      id: index,
      title: article.title,
      url: article.url,
      source: this.extractDomain(article.url),
      publishDate: new Date(article.seendate),
      excerpt: this.generateExcerpt(article.title)
    })).sort((a, b) => b.publishDate - a.publishDate);
  }

  extractDomain(url) {
    try {
      return new URL(url).hostname.replace('www.', '');
    } catch {
      return 'Unknown Source';
    }
  }

  generateExcerpt(title) {
    const excerpts = [
      'Breaking developments continue to unfold in this evolving story...',
      'New information emerges as the situation develops further...',
      'Additional details have been revealed in recent reports...',
      'The story continues to develop with new insights...',
      'Updated coverage provides fresh perspective on events...'
    ];
    return excerpts[Math.floor(Math.random() * excerpts.length)];
  }

  renderTimeline(timelineData) {
    const timelineItems = document.getElementById('timeline-items');
    
    if (!timelineData.length) {
      timelineItems.innerHTML = '<div class="no-data">No related stories found</div>';
      return;
    }

    // Create unified positioning system
    const years = timelineData.map(item => item.year).filter(Boolean);
    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);
    
    // Timeline configuration - ensure cards stay within bounds
    const containerHeight = 1400;
    const topPadding = 100; // Space from top
    const bottomPadding = 150; // Space before PAST marker
    const availableHeight = containerHeight - topPadding - bottomPadding;
    const totalYearSpan = maxYear - minYear;
    
    // Create positioning function that both cards and ruler will use
    this.timelineConfig = {
      minYear,
      maxYear,
      containerHeight,
      topPadding,
      bottomPadding,
      availableHeight,
      totalYearSpan,
      getPositionForYear: (year) => {
        const yearsFromTop = maxYear - year;
        const positionPixels = topPadding + (yearsFromTop / totalYearSpan) * availableHeight;
        return Math.round((positionPixels / containerHeight) * 10000) / 100; // More precise rounding
      }
    };

    // Generate ruler with exact same positioning
    this.generateTimelineRuler();

    // Position timeline cards using exact positioning (no spacing adjustments)  
    timelineItems.innerHTML = timelineData.map((item, index) => {
      const yearPosition = this.timelineConfig.getPositionForYear(item.year);
      
      return `
        <div class="timeline-item ${index === 0 ? 'timeline-item-current' : ''}" 
             data-item-id="${item.id}" 
             style="top: ${yearPosition}%"
             data-year="${item.year}"
             data-index="${index}">
          <div class="timeline-year-label">${item.year}</div>
          ${item.image ? `<img src="${item.image}" alt="${this.escapeHtml(item.title)}" class="timeline-item-image" loading="lazy">` : ''}
          <div class="timeline-item-meta">
            <span class="timeline-item-time">${item.timeAgo || this.formatDate(item.publishDate)}</span>
            <a href="${item.url}" class="timeline-item-source" target="_blank" rel="noopener">${item.source}</a>
          </div>
          <h3 class="timeline-item-title">${this.escapeHtml(item.title)}</h3>
          <p class="timeline-item-excerpt">${item.excerpt}</p>
        </div>
      `;
    }).join('');

    this.setupTimelineHoverEffects();
    this.animateTimelineUnfurl(timelineData);
  }

  generateTimelineRuler() {
    const timelineTicks = document.getElementById('timeline-ticks');
    if (!timelineTicks || !this.timelineConfig) return;

    const { minYear, maxYear, getPositionForYear } = this.timelineConfig;
    const ticks = [];
    
    // Generate all years from minYear to maxYear
    for (let year = minYear; year <= maxYear; year++) {
      const position = getPositionForYear(year);
      const isDecade = year % 10 === 0;
      const isCurrentYear = year === new Date().getFullYear();
      
      // Determine tick type
      let tickClass = 'timeline-tick';
      let showLabel = false;
      
      if (isCurrentYear) {
        tickClass += ' current-year major';
        showLabel = true;
      } else if (isDecade) {
        tickClass += ' decade major';
        showLabel = true;
      } else if (year % 5 === 0) {
        tickClass += ' five-year';
        showLabel = true;
      }
      
      ticks.push(`
        <div class="${tickClass}" style="top: ${position}%" data-year="${year}">
          ${showLabel ? year : ''}
        </div>
      `);
      
      // Add monthly ticks for years that have reasonable spacing
      const totalYearSpan = maxYear - minYear;
      if (totalYearSpan <= 50) { // Only add monthly ticks if timeline span is reasonable
        for (let month = 1; month < 12; month++) {
          const monthPosition = getPositionForYear(year + (month / 12));
          ticks.push(`
            <div class="timeline-tick monthly" style="top: ${monthPosition}%" data-year="${year}" data-month="${month}">
            </div>
          `);
        }
      }
    }

    timelineTicks.innerHTML = ticks.join('');
  }

  setupTimelineHoverEffects() {
    const timelineItems = document.querySelectorAll('.timeline-item');
    
    timelineItems.forEach((item, index) => {
      item.addEventListener('mouseenter', () => {
        timelineItems.forEach((otherItem, otherIndex) => {
          if (otherIndex !== index) {
            const distance = Math.abs(otherIndex - index);
            const pushAmount = Math.max(0, 15 - distance * 8);
            const direction = otherIndex < index ? -1 : 1;
            
            if (pushAmount > 0) {
              otherItem.style.transform += ` translateY(${direction * pushAmount}px)`;
              otherItem.style.opacity = '0.8';
            }
          }
        });
      });
      
      item.addEventListener('mouseleave', () => {
        timelineItems.forEach((otherItem) => {
          if (!otherItem.classList.contains('timeline-item-selected')) {
            otherItem.style.transform = otherItem.style.transform.replace(/translateY\([^)]*\)/g, '');
            otherItem.style.opacity = '1';
          }
        });
      });

      item.addEventListener('click', (e) => {
        e.preventDefault();
        this.handleTimelineSelection(item, index);
      });
    });
  }

  handleTimelineSelection(selectedItem, selectedIndex) {
    const timelineItems = document.querySelectorAll('.timeline-item');
    const timelineContainer = document.querySelector('.timeline-container');

    // Check if clicking the same item to deselect
    const isAlreadySelected = selectedItem.classList.contains('timeline-item-selected');

    if (isAlreadySelected) {
      // Deselect and return to normal timeline view
      this.clearTimelineSelection();
      return;
    }

    // Remove previous selections
    timelineItems.forEach(item => {
      item.classList.remove('timeline-item-selected');
    });
    timelineContainer.classList.add('timeline-blurred');

    // Add selection to clicked item
    selectedItem.classList.add('timeline-item-selected');

    // Apply blur and scale effects to other items
    timelineItems.forEach((item, index) => {
      if (index !== selectedIndex) {
        item.style.filter = 'blur(3px)';
        item.style.opacity = '0.4';
        item.style.transform = 'scale(0.95)';
      } else {
        item.style.filter = 'none';
        item.style.opacity = '1';
        item.style.transform = 'translateX(15px) scale(1.08)';
      }
    });
  }

  clearTimelineSelection() {
    const timelineItems = document.querySelectorAll('.timeline-item');
    const timelineContainer = document.querySelector('.timeline-container');

    timelineItems.forEach(item => {
      item.classList.remove('timeline-item-selected');
      item.style.filter = '';
      item.style.opacity = '';
      item.style.transform = '';
    });
    
    timelineContainer.classList.remove('timeline-blurred');
  }

  animateTimelineUnfurl(timelineData) {
    const timelineSection = document.getElementById('timeline');
    const timelineItems = document.querySelectorAll('.timeline-item');
    const timelineLine = document.querySelector('.timeline-line');
    const timelineTicks = document.querySelectorAll('.timeline-tick');
    const timelineConnector = document.querySelector('.timeline-connector');

    // Reset connector animation
    if (timelineConnector) {
      timelineConnector.style.animation = 'none';
      setTimeout(() => {
        timelineConnector.style.animation = 'connectorGrow 0.8s cubic-bezier(0.23, 1, 0.32, 1) forwards';
      }, 10);
    }

    timelineSection.style.transform = 'translateY(20px)';
    timelineSection.style.opacity = '0';
    
    setTimeout(() => {
      timelineSection.style.transition = 'all 0.6s cubic-bezier(0.23, 1, 0.32, 1)';
      timelineSection.style.transform = 'translateY(0)';
      timelineSection.style.opacity = '1';
    }, 200);

    timelineLine.style.height = '0';
    timelineLine.style.transition = 'height 1.2s cubic-bezier(0.23, 1, 0.32, 1)';
    
    setTimeout(() => {
      timelineLine.style.height = '100%';
    }, 600);

    timelineTicks.forEach((tick, index) => {
      tick.style.opacity = '0';
      tick.style.transform = 'translateX(-10px)';
      
      // Get the tick's position to animate top-to-bottom
      const tickPosition = parseFloat(tick.style.top) || 0;
      const animationDelay = 800 + (tickPosition * 8); // 8ms per % position
      
      setTimeout(() => {
        tick.style.transition = 'all 0.4s cubic-bezier(0.23, 1, 0.32, 1)';
        tick.style.opacity = '1';
        tick.style.transform = 'translateX(0)';
      }, animationDelay);
    });

    timelineItems.forEach((item, index) => {
      item.style.opacity = '0';
      item.style.transform = 'translateX(-30px) scale(0.95)';
      
      setTimeout(() => {
        item.style.transition = 'all 0.6s cubic-bezier(0.23, 1, 0.32, 1)';
        item.style.opacity = '1';
        item.style.transform = 'translateX(0) scale(1)';
      }, 1000 + (index * 120));
    });
  }

  formatDate(date) {
    const now = new Date();
    const diffInMinutes = Math.floor((now - date) / (1000 * 60));
    const diffInHours = Math.floor(diffInMinutes / 60);
    const diffInDays = Math.floor(diffInHours / 24);

    if (diffInMinutes < 60) {
      return `${diffInMinutes} minutes ago`;
    } else if (diffInHours < 24) {
      return `${diffInHours} hours ago`;
    } else if (diffInDays < 7) {
      return `${diffInDays} days ago`;
    } else {
      return date.toLocaleDateString();
    }
  }

  escapeHtml(unsafe) {
    return unsafe
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  async loadInitialStories() {
    try {
      const topStories = await this.fetchTopStories();
      this.renderTopStories(topStories);
    } catch (error) {
      console.error('Error loading initial stories:', error);
    }
  }

  async fetchTopStories() {
    const queries = [
      'breaking news',
      'politics',
      'technology',
      'climate change',
      'economy'
    ];

    const randomQuery = queries[Math.floor(Math.random() * queries.length)];
    
    try {
      const baseUrl = 'https://api.gdeltproject.org/api/v2/doc/doc';
      const params = new URLSearchParams({
        query: randomQuery,
        mode: 'artlist',
        format: 'json',
        timespan: '1day',
        maxrecords: 5,
        sort: 'DateDesc'
      });

      const response = await fetch(`${baseUrl}?${params}`);
      if (!response.ok) throw new Error('Failed to fetch');
      
      const data = await response.json();
      return this.processTopStoriesData(data);
    } catch (error) {
      return this.getMockStories();
    }
  }

  processTopStoriesData(data) {
    if (!data.articles) return this.getMockStories();

    return data.articles.slice(0, 3).map((article, index) => ({
      id: index + 1,
      title: article.title,
      excerpt: this.generateExcerpt(article.title),
      category: this.categorizeStory(article.title),
      timeAgo: this.getRandomTimeAgo(),
      relatedCount: Math.floor(Math.random() * 15) + 5
    }));
  }

  getSampleTimelineData(storyId, storyTitle) {
    const timelineTemplates = {
      1: [
        {
          title: "Russian Revolution Centenary: Lessons for Modern Democracy",
          source: "history.com",
          timeAgo: "Today",
          year: 2025,
          excerpt: "As we mark over a century since the Russian Revolution, scholars examine how the collapse of Tsarist autocracy and rise of Bolshevism continues to shape contemporary political movements and democratic institutions worldwide. New archival discoveries shed light on the revolution's global impact.",
          url: "https://history.com/russian-revolution-2025",
          image: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=300&h=180&fit=crop"
        },
        {
          title: "Stalin's Death Triggers Power Struggle in USSR",
          source: "nytimes.com",
          timeAgo: "72 years ago",
          year: 1953,
          excerpt: "The death of Soviet dictator Joseph Stalin on March 5th creates unprecedented uncertainty in the Communist world. Kremlin insiders struggle for control as the personality cult surrounding Stalin begins to crumble, marking the end of an era of terror and the beginning of de-Stalinization.",
          url: "https://nytimes.com/stalin-death-1953",
          image: "https://images.unsplash.com/photo-1551817958-d9d86fb29431?w=300&h=180&fit=crop"
        },
        {
          title: "World War II Begins as Germany Invades Poland",
          source: "washingtonpost.com",
          timeAgo: "86 years ago",
          year: 1939,
          excerpt: "Hitler's invasion of Poland on September 1st triggers World War II as Britain and France declare war on Germany. The Soviet Union, bound by the Molotov-Ribbentrop Pact, invades Poland from the east, beginning the deadliest conflict in human history that will reshape the global order.",
          url: "https://washingtonpost.com/wwii-begins-1939",
          image: "https://images.unsplash.com/photo-1551817958-d9d86fb29431?w=300&h=180&fit=crop"
        },
        {
          title: "Lenin Dies, Stalin Begins Rise to Power",
          source: "guardian.com",
          timeAgo: "101 years ago",
          year: 1924,
          excerpt: "Vladimir Lenin's death on January 21st leaves a power vacuum in the young Soviet state. Despite Lenin's Testament warning against Stalin's accumulation of power, the Georgian revolutionary begins his methodical elimination of rivals, setting the stage for decades of totalitarian rule.",
          url: "https://guardian.com/lenin-death-1924",
          image: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=300&h=180&fit=crop"
        },
        {
          title: "Bolsheviks Seize Winter Palace in October Revolution",
          source: "bbc.com",
          timeAgo: "108 years ago",
          year: 1917,
          excerpt: "Lenin's Bolsheviks storm the Winter Palace in Petrograd on October 25th (November 7th, new style), overthrowing Kerensky's Provisional Government. The coup, involving minimal bloodshed, establishes Communist rule and begins the transformation of the Russian Empire into the Soviet Union.",
          url: "https://bbc.com/october-revolution-1917",
          image: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=300&h=180&fit=crop"
        },
        {
          title: "Tsar Nicholas II Abdicates, Ending 300 Years of Romanov Rule",
          source: "apnews.com",
          timeAgo: "108 years ago",
          year: 1917,
          excerpt: "Facing military defeats, economic collapse, and widespread civil unrest, Tsar Nicholas II abdicates on March 15th, ending three centuries of Romanov dynasty rule. The February Revolution establishes a Provisional Government, but Russia's participation in World War I continues to drain the nation.",
          url: "https://apnews.com/tsar-abdication-1917",
          image: "https://images.unsplash.com/photo-1541746972996-4e0b0f93e586?w=300&h=180&fit=crop"
        },
        {
          title: "Bloody Sunday Massacre Sparks 1905 Revolution",
          source: "nytimes.com",
          timeAgo: "120 years ago",
          year: 1905,
          excerpt: "Imperial troops fire on peaceful protesters led by Father Gapon outside the Winter Palace on January 9th, killing hundreds and shattering the people's faith in Tsar Nicholas II. The massacre triggers months of strikes, mutinies, and peasant uprisings across the Russian Empire.",
          url: "https://nytimes.com/bloody-sunday-1905",
          image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=300&h=180&fit=crop"
        },
        {
          title: "Alexander II Assassinated by Revolutionary Terrorists",
          source: "telegraph.co.uk",
          timeAgo: "144 years ago",
          year: 1881,
          excerpt: "Tsar Alexander II, the 'Liberator' who freed the serfs, is killed by a bomb thrown by members of the People's Will on March 13th in St. Petersburg. His assassination ends the era of Great Reforms and leads to increased repression under Alexander III, setting the stage for future revolutionary movements.",
          url: "https://telegraph.co.uk/alexander-assassination-1881",
          image: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=300&h=180&fit=crop"
        }
      ],
      2: [
        {
          title: "EU Suspends Accession Talks Over Border Disputes",
          source: "bbc.com",
          timeAgo: "5 years ago",
          year: 2020,
          excerpt: "European Union freezes Serbia's EU membership negotiations following escalation in Kosovo border tensions and failure to implement previous agreements. The decision marks a significant setback for Balkan integration efforts and regional stability initiatives.",
          url: "https://bbc.com/balkans2020",
          image: "https://images.unsplash.com/photo-1494783367193-149034c05e8f?w=300&h=180&fit=crop"
        },
        {
          title: "Brussels Agreement Signed with High Hopes",
          source: "guardian.com",
          timeAgo: "10 years ago",
          year: 2015,
          excerpt: "Serbia and Kosovo sign historic normalization agreement mediated by EU, establishing framework for diplomatic recognition and economic cooperation. The breakthrough accord promises to reshape regional dynamics and accelerate European integration prospects for both nations.",
          url: "https://guardian.com/brussels-agreement",
          image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&h=180&fit=crop"
        },
        {
          title: "Kosovo Declares Independence from Serbia",
          source: "washingtonpost.com",
          timeAgo: "17 years ago",
          year: 2008,
          excerpt: "Kosovo's parliament declares independence, sparking celebrations in Pristina but fierce opposition from Belgrade as international recognition remains divided. The historic moment caps decades of struggle for self-determination in the disputed territory.",
          url: "https://washingtonpost.com/kosovo-independence",
          image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=300&h=180&fit=crop"
        },
        {
          title: "NATO Begins Bombing Campaign in Yugoslavia",
          source: "cnn.com",
          timeAgo: "26 years ago",
          year: 1999,
          excerpt: "NATO launches Operation Allied Force against Yugoslav forces in Kosovo, marking major escalation in international intervention in Balkans conflict. The 78-day air campaign represents the alliance's largest military operation since World War II.",
          url: "https://cnn.com/nato-bombing",
          image: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=300&h=180&fit=crop"
        },
        {
          title: "Dayton Peace Accords End Bosnian War",
          source: "nytimes.com",
          timeAgo: "30 years ago",
          year: 1995,
          excerpt: "Historic peace agreement signed in Ohio brings end to three-year Bosnian conflict, establishing framework for post-war reconstruction and reconciliation. The comprehensive settlement divides Bosnia into ethnic federations while preserving territorial integrity.",
          url: "https://nytimes.com/dayton-accords",
          image: "https://images.unsplash.com/photo-1541746972996-4e0b0f93e586?w=300&h=180&fit=crop"
        },
        {
          title: "Yugoslavia Begins to Fracture",
          source: "apnews.com",
          timeAgo: "34 years ago",
          year: 1991,
          excerpt: "Slovenia and Croatia declare independence from Yugoslavia as ethnic tensions escalate across the federation, marking beginning of decade-long conflict. The dissolution triggers the most devastating European wars since World War II, reshaping the Balkans forever.",
          url: "https://apnews.com/yugoslavia-breakup",
          image: "https://images.unsplash.com/photo-1551817958-d9d86fb29431?w=300&h=180&fit=crop"
        }
      ],
      2: [
        {
          title: "Silicon Valley Faces AI Regulation Breakthrough",
          source: "wired.com",
          timeAgo: "Today",
          year: 2025,
          excerpt: "Landmark federal legislation passes establishing comprehensive AI safety standards as concerns over autonomous systems reach critical mass. The sweeping regulations address everything from algorithmic bias to deepfake detection, fundamentally reshaping the tech industry's approach to artificial intelligence.",
          url: "https://wired.com/ai-regulation-2025",
          image: "https://images.unsplash.com/photo-1518709268805-4e9042af2176?w=300&h=180&fit=crop"
        },
        {
          title: "ChatGPT Sparks Global AI Arms Race",
          source: "techcrunch.com",
          timeAgo: "3 years ago",
          year: 2022,
          excerpt: "OpenAI's breakthrough chatbot triggers massive investment surge in AI development as tech giants scramble to compete in generative AI market. The launch fundamentally changes public perception of AI capabilities and accelerates widespread adoption across industries.",
          url: "https://techcrunch.com/chatgpt-revolution",
          image: "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=300&h=180&fit=crop"
        },
        {
          title: "Deep Learning Revolutionizes Image Recognition",
          source: "nature.com",
          timeAgo: "9 years ago",
          year: 2016,
          excerpt: "Google's AlphaGo defeats world champion Lee Sedol, demonstrating unprecedented machine learning capabilities and sparking new wave of AI research. The historic victory marks a turning point in artificial intelligence development and public understanding of machine capabilities.",
          url: "https://nature.com/alphago-victory",
          image: "https://images.unsplash.com/photo-1606092195730-5d7b9af1efc5?w=300&h=180&fit=crop"
        },
        {
          title: "Facebook Launches Social Media Revolution",
          source: "reuters.com",
          timeAgo: "15 years ago",
          year: 2010,
          excerpt: "Social networking platform reaches 500 million users, fundamentally changing how humans connect and share information globally. The milestone represents unprecedented social connectivity and marks the beginning of the social media era's dominance over traditional communication methods.",
          url: "https://reuters.com/facebook-milestone",
          image: "https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=300&h=180&fit=crop"
        },
        {
          title: "Google IPO Transforms Search Landscape",
          source: "wsj.com",
          timeAgo: "21 years ago",
          year: 2004,
          excerpt: "Search engine giant goes public with $23 billion valuation, establishing dominance in information retrieval and digital advertising. The IPO validates the internet business model and sets the stage for Google's transformation into a global technology conglomerate.",
          url: "https://wsj.com/google-ipo",
          image: "https://images.unsplash.com/photo-1573804633927-bfcbcd909acd?w=300&h=180&fit=crop"
        },
        {
          title: "Dot-Com Bubble Bursts, Tech Stocks Crash",
          source: "cnn.com",
          timeAgo: "25 years ago",
          year: 2000,
          excerpt: "Internet speculation ends in massive market correction as overvalued tech companies collapse, reshaping Silicon Valley landscape. The crash eliminates trillions in market value but ultimately leads to more sustainable business models and the emergence of today's tech giants.",
          url: "https://cnn.com/dotcom-crash",
          image: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=300&h=180&fit=crop"
        },
        {
          title: "World Wide Web Goes Public",
          source: "guardian.com",
          timeAgo: "34 years ago",
          year: 1991,
          excerpt: "Tim Berners-Lee releases first web browser and server to public, launching digital revolution that will transform human communication and commerce. The groundbreaking innovation creates the foundation for the modern internet and fundamentally alters how information is shared globally.",
          url: "https://guardian.com/web-launch",
          image: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=300&h=180&fit=crop"
        }
      ],
      3: [
        {
          title: "Global Temperature Rise Hits 2°C Above Pre-Industrial",
          source: "guardian.com",
          timeAgo: "Today",
          year: 2025,
          excerpt: "Scientists confirm humanity has crossed critical climate threshold as extreme weather events intensify worldwide, triggering emergency response protocols.",
          url: "https://guardian.com/2-degrees-crossed"
        },
        {
          title: "Paris Climate Agreement Enters Into Force",
          source: "reuters.com",
          timeAgo: "5 years ago",
          year: 2020,
          excerpt: "Historic global accord becomes binding international law as 195 nations commit to limiting warming to 1.5°C above pre-industrial levels.",
          url: "https://reuters.com/paris-agreement"
        },
        {
          title: "Copenhagen Climate Summit Ends in Disappointment",
          source: "bbc.com",
          timeAgo: "10 years ago",
          year: 2015,
          excerpt: "International climate negotiations collapse as developed and developing nations fail to reach binding emissions reduction agreement.",
          url: "https://bbc.com/copenhagen-failure"
        },
        {
          title: "Kyoto Protocol Adopted Despite US Opposition",
          source: "nytimes.com",
          timeAgo: "15 years ago",
          year: 2010,
          excerpt: "International treaty establishing first legally binding emissions limits takes effect, but faces challenges from major polluter non-participation.",
          url: "https://nytimes.com/kyoto-protocol"
        },
        {
          title: "Al Gore Warns Congress of Climate Crisis",
          source: "washingtonpost.com",
          timeAgo: "20 years ago",
          year: 2005,
          excerpt: "Former Vice President presents compelling evidence of global warming to skeptical lawmakers, helping bring climate change to mainstream attention.",
          url: "https://washingtonpost.com/gore-testimony"
        },
        {
          title: "Ozone Layer Hole Discovered Over Antarctica",
          source: "nature.com",
          timeAgo: "25 years ago",
          year: 2000,
          excerpt: "British scientists reveal massive depletion of stratospheric ozone, sparking first global environmental protection agreement in modern history.",
          url: "https://nature.com/ozone-discovery"
        },
        {
          title: "First Climate Models Predict Global Warming",
          source: "sciencemag.org",
          timeAgo: "30 years ago",
          year: 1995,
          excerpt: "Computer simulations show greenhouse gases will cause significant planetary warming, launching decades of climate research and advocacy.",
          url: "https://sciencemag.org/first-models"
        }
      ]
    };

    const template = timelineTemplates[storyId] || timelineTemplates[1];
    
    return template.map((item, index) => ({
      id: index,
      title: item.title,
      url: item.url,
      source: item.source,
      publishDate: new Date(Date.now() - (index + 1) * 3600000),
      excerpt: item.excerpt,
      timeAgo: item.timeAgo,
      year: item.year
    }));
  }

  getMockStories() {
    return [
      {
        id: 1,
        title: "BREAKING: Winter Palace Seized as Bolsheviks Overthrow Provisional Government",
        excerpt: "Revolutionary forces led by Vladimir Lenin have stormed the Winter Palace in Petrograd, arresting members of the Provisional Government in what appears to be a complete takeover of power. Gunfire echoes through the streets as the Bolshevik Party declares the establishment of Soviet rule...",
        category: "Breaking",
        timeAgo: "2 hours ago",
        relatedCount: 8,
        year: 2025,
        image: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=240&fit=crop"
      },
      {
        id: 2,
        title: "Silicon Valley Faces AI Regulation Breakthrough",
        excerpt: "Landmark federal legislation passes establishing comprehensive AI safety standards as concerns over autonomous systems reach critical mass...",
        category: "Technology",
        timeAgo: "Today",
        relatedCount: 7,
        year: 2025,
        image: "https://images.unsplash.com/photo-1518709268805-4e9042af2176?w=400&h=240&fit=crop"
      },
      {
        id: 3,
        title: "Global Temperature Rise Hits 2°C Above Pre-Industrial",
        excerpt: "Scientists confirm humanity has crossed critical climate threshold as extreme weather events intensify worldwide...",
        category: "Climate",
        timeAgo: "Today",
        relatedCount: 7,
        year: 2025,
        image: "https://images.unsplash.com/photo-1569163139394-de4e4f43e4e5?w=400&h=240&fit=crop"
      },
      {
        id: 4,
        title: "European Union Announces Historic Defense Alliance",
        excerpt: "EU leaders sign landmark military cooperation agreement, establishing joint defense capabilities amid growing global tensions...",
        category: "Defense",
        timeAgo: "Today",
        relatedCount: 9,
        image: "https://images.unsplash.com/photo-1494783367193-149034c05e8f?w=400&h=240&fit=crop"
      },
      {
        id: 5,
        title: "Breakthrough in Quantum Computing Achieved",
        excerpt: "Scientists demonstrate error-corrected quantum computer capable of practical applications, revolutionizing computing landscape...",
        category: "Science",
        timeAgo: "Today",
        relatedCount: 12,
        image: "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=400&h=240&fit=crop"
      },
      {
        id: 6,
        title: "Global Food Crisis Threatens Millions",
        excerpt: "Climate change and supply chain disruptions combine to create unprecedented food security challenges across multiple continents...",
        category: "Crisis",
        timeAgo: "Today",
        relatedCount: 15,
        image: "https://images.unsplash.com/photo-1594736797933-d0bdb6a11db5?w=400&h=240&fit=crop"
      },
      {
        id: 7,
        title: "Space Station Mission Marks New Era",
        excerpt: "International crew begins groundbreaking research mission aboard newly expanded orbital laboratory facility...",
        category: "Space",
        timeAgo: "Today",
        relatedCount: 8,
        image: "https://images.unsplash.com/photo-1446776653964-20c1d3a81b06?w=400&h=240&fit=crop"
      },
      {
        id: 8,
        title: "Revolutionary Cancer Treatment Shows Promise",
        excerpt: "Gene therapy breakthrough demonstrates 85% success rate in clinical trials, offering hope to millions worldwide...",
        category: "Medicine",
        timeAgo: "Today",
        relatedCount: 11,
        image: "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400&h=240&fit=crop"
      },
      {
        id: 9,
        title: "Arctic Ice Shelf Collapse Accelerates",
        excerpt: "Massive Antarctic ice sheet breaks away as global warming effects intensify, threatening coastal cities...",
        category: "Environment",
        timeAgo: "Today",
        relatedCount: 13,
        image: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=240&fit=crop"
      },
      {
        id: 10,
        title: "Central Bank Digital Currency Launches",
        excerpt: "First major economy officially adopts blockchain-based national currency, reshaping global finance...",
        category: "Finance",
        timeAgo: "Today",
        relatedCount: 9,
        image: "https://images.unsplash.com/photo-1620321023374-d1a68fbc720d?w=400&h=240&fit=crop"
      },
      {
        id: 11,
        title: "Mars Colony Construction Begins",
        excerpt: "SpaceX and international partners break ground on first permanent human settlement on Red Planet...",
        category: "Space",
        timeAgo: "Today",
        relatedCount: 16,
        image: "https://images.unsplash.com/photo-1614728263952-84ea256f9679?w=400&h=240&fit=crop"
      },
      {
        id: 12,
        title: "Neural Interface Technology Approved",
        excerpt: "Brain-computer implants receive regulatory approval for treating paralysis, marking medical milestone...",
        category: "Medicine",
        timeAgo: "Today",
        relatedCount: 10,
        image: "https://images.unsplash.com/photo-1559757175-0eb30cd8c063?w=400&h=240&fit=crop"
      },
      {
        id: 13,
        title: "Renewable Energy Surpasses Fossil Fuels",
        excerpt: "Solar and wind power generation exceeds coal and gas for first time in history across major economies...",
        category: "Energy",
        timeAgo: "Today",
        relatedCount: 14,
        image: "https://images.unsplash.com/photo-1508615039623-a25605d2b022?w=400&h=240&fit=crop"
      },
      {
        id: 14,
        title: "Ancient Civilization Discovered in Amazon",
        excerpt: "Archaeological team uncovers sophisticated 2,000-year-old urban complex hidden beneath rainforest canopy...",
        category: "Archaeology",
        timeAgo: "Today",
        relatedCount: 6,
        image: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&h=240&fit=crop"
      },
      {
        id: 15,
        title: "Ocean Cleanup Project Shows Success",
        excerpt: "Massive plastic removal systems extract record amounts of waste from Pacific Garbage Patch...",
        category: "Environment",
        timeAgo: "Today",
        relatedCount: 8,
        image: "https://images.unsplash.com/photo-1583212292454-1fe6229603b7?w=400&h=240&fit=crop"
      }
    ];
  }

  categorizeStory(title) {
    const categories = {
      'Politics': ['election', 'government', 'policy', 'congress', 'senate', 'president'],
      'Technology': ['tech', 'AI', 'software', 'digital', 'cyber', 'innovation'],
      'Climate': ['climate', 'environment', 'weather', 'carbon', 'renewable'],
      'Economy': ['economy', 'market', 'business', 'finance', 'trade'],
      'Health': ['health', 'medical', 'hospital', 'vaccine', 'disease']
    };

    const lowerTitle = title.toLowerCase();
    for (const [category, keywords] of Object.entries(categories)) {
      if (keywords.some(keyword => lowerTitle.includes(keyword))) {
        return category;
      }
    }
    return 'Breaking';
  }

  getRandomTimeAgo() {
    const options = ['1 hour ago', '2 hours ago', '3 hours ago', '4 hours ago', '6 hours ago'];
    return options[Math.floor(Math.random() * options.length)];
  }

  renderTopStories(stories) {
    const storiesScroll = document.getElementById('stories-scroll');
    storiesScroll.innerHTML = stories.map(story => `
      <article class="story-card ${story.category.toLowerCase()}" data-story-id="${story.id}">
        <div class="card-content">
          <img src="${story.image}" alt="${this.escapeHtml(story.title)}" class="story-image" loading="lazy">
          <div class="story-meta">
            <span class="category ${story.category.toLowerCase()}">${story.category}</span>
            <span class="time">${story.timeAgo}</span>
          </div>
          <h3 class="story-title">${this.escapeHtml(story.title)}</h3>
          <p class="story-excerpt">${story.excerpt}</p>
          <div class="story-stats">
            <span class="related-count">${story.relatedCount} related stories</span>
            <span class="expand-hint">Click to see timeline</span>
          </div>
        </div>
        <div class="card-overlay"></div>
      </article>
    `).join('');
  }

  initializeScrolling() {
    const scrollContainer = document.getElementById('stories-scroll');
    const leftArrow = document.querySelector('.scroll-left');
    const rightArrow = document.querySelector('.scroll-right');

    if (!scrollContainer || !leftArrow || !rightArrow) return;

    const updateArrowStates = () => {
      const { scrollLeft, scrollWidth, clientWidth } = scrollContainer;
      leftArrow.disabled = scrollLeft <= 0;
      rightArrow.disabled = scrollLeft >= scrollWidth - clientWidth - 1;
    };

    leftArrow.addEventListener('click', () => {
      scrollContainer.scrollBy({ left: -350, behavior: 'smooth' });
    });

    rightArrow.addEventListener('click', () => {
      scrollContainer.scrollBy({ left: 350, behavior: 'smooth' });
    });

    scrollContainer.addEventListener('scroll', updateArrowStates);
    
    setTimeout(updateArrowStates, 100);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new NewsTimeline();
});

const style = document.createElement('style');
style.textContent = `
  .loading, .error, .no-data {
    text-align: center;
    padding: 2rem;
    color: var(--text-secondary);
    font-style: italic;
  }
  
  .error {
    color: #ff6b6b;
  }
  
  .loading::after {
    content: '';
    display: inline-block;
    width: 20px;
    height: 20px;
    border: 2px solid var(--text-secondary);
    border-radius: 50%;
    border-top-color: var(--accent-color);
    animation: spin 1s linear infinite;
    margin-left: 10px;
  }
  
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;
document.head.appendChild(style);