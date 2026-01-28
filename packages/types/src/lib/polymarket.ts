export interface Event {
    id:                  string;
    ticker:              string;
    slug:                string;
    title:               string;
    description:         string;
    resolutionSource:    string;
    startDate:           Date;
    creationDate:        Date;
    endDate:             Date;
    image:               string;
    icon:                string;
    active:              boolean;
    closed:              boolean;
    archived:            boolean;
    new:                 boolean;
    featured:            boolean;
    restricted:          boolean;
    liquidity:           number;
    volume:              number;
    openInterest:        number;
    sortBy:              string;
    category:            string;
    published_at:        string;
    createdAt:           Date;
    updatedAt:           Date;
    competitive:         number;
    volume24hr:          number;
    volume1wk:           number;
    volume1mo:           number;
    volume1yr:           number;
    liquidityAmm:        number;
    liquidityClob:       number;
    commentCount:        number;
    markets:             Market[];
    series:              Serie[];
    tags:                Tag[];
    cyom:                boolean;
    closedTime:          Date;
    showAllOutcomes:     boolean;
    showMarketImages:    boolean;
    enableNegRisk:       boolean;
    seriesSlug:          string;
    negRiskAugmented:    boolean;
    pendingDeployment:   boolean;
    deploying:           boolean;
    requiresTranslation: boolean;
}

export interface Market {
    id:                           string;
    question:                     string;
    conditionId:                  string;
    slug:                         string;
    resolutionSource:             string;
    endDate:                      Date;
    category:                     string;
    liquidity:                    string;
    startDate:                    Date;
    fee:                          string;
    image:                        string;
    icon:                         string;
    description:                  string;
    outcomes:                     string;
    outcomePrices:                string;
    volume:                       string;
    active:                       boolean;
    marketType:                   string;
    closed:                       boolean;
    marketMakerAddress:           string;
    updatedBy:                    number;
    createdAt:                    Date;
    updatedAt:                    Date;
    closedTime:                   string;
    wideFormat:                   boolean;
    new:                          boolean;
    sentDiscord:                  boolean;
    featured:                     boolean;
    submitted_by:                 string;
    twitterCardLocation:          string;
    twitterCardLastRefreshed:     string;
    archived:                     boolean;
    resolvedBy:                   string;
    restricted:                   boolean;
    volumeNum:                    number;
    liquidityNum:                 number;
    endDateIso:                   Date;
    startDateIso:                 Date;
    hasReviewedDates:             boolean;
    readyForCron:                 boolean;
    volume24hr:                   number;
    volume1wk:                    number;
    volume1mo:                    number;
    volume1yr:                    number;
    clobTokenIds:                 string;
    fpmmLive:                     boolean;
    volume1wkAmm:                 number;
    volume1moAmm:                 number;
    volume1yrAmm:                 number;
    volume1wkClob:                number;
    volume1moClob:                number;
    volume1yrClob:                number;
    creator:                      string;
    ready:                        boolean;
    funded:                       boolean;
    cyom:                         boolean;
    competitive:                  number;
    pagerDutyNotificationEnabled: boolean;
    approved:                     boolean;
    rewardsMinSize:               number;
    rewardsMaxSpread:             number;
    spread:                       number;
    oneDayPriceChange:            number;
    oneHourPriceChange:           number;
    oneWeekPriceChange:           number;
    oneMonthPriceChange:          number;
    oneYearPriceChange:           number;
    lastTradePrice:               number;
    bestBid:                      number;
    bestAsk:                      number;
    clearBookOnStart:             boolean;
    manualActivation:             boolean;
    negRiskOther:                 boolean;
    umaResolutionStatuses:        string;
    pendingDeployment:            boolean;
    deploying:                    boolean;
    rfqEnabled:                   boolean;
    holdingRewardsEnabled:        boolean;
    feesEnabled:                  boolean;
    requiresTranslation:          boolean;
}

export interface Serie {
    id:                  string;
    ticker:              string;
    slug:                string;
    title:               string;
    seriesType:          string;
    recurrence:          string;
    image:               string;
    icon:                string;
    layout:              string;
    active:              boolean;
    closed:              boolean;
    archived:            boolean;
    new:                 boolean;
    featured:            boolean;
    restricted:          boolean;
    publishedAt:         string;
    createdBy:           string;
    updatedBy:           string;
    createdAt:           Date;
    updatedAt:           Date;
    commentsEnabled:     boolean;
    competitive:         string;
    volume24hr:          number;
    startDate:           Date;
    commentCount:        number;
    requiresTranslation: boolean;
}

export interface Tag {
    id:                  string;
    label:               string;
    slug:                string;
    forceShow:           boolean;
    updatedAt:           Date;
    requiresTranslation: boolean;
}

export interface ListMarketsParams {
  limit?: number;
  offset?: number;
  order?: string; // Comma-separated list of fields to order by
  ascending?: boolean;
  id?: number[];
  slug?: string[];
  clob_token_ids?: string[];
  condition_ids?: string[];
  market_maker_address?: string[];
  liquidity_num_min?: number;
  liquidity_num_max?: number;
  volume_num_min?: number;
  volume_num_max?: number;
  start_date_min?: string;
  start_date_max?: string;
  end_date_min?: string;
  end_date_max?: string;
  tag_id?: number;
  related_tags?: boolean;
  cyom?: boolean;
  uma_resolution_status?: string;
  game_id?: string;
  sports_market_types?: string[];
  rewards_min_size?: number;
  question_ids?: string[];
  include_tag?: boolean;
  closed?: boolean;
}

export interface ListEventsParams {
  limit?: number;
  offset?: number;
  order?: string; // Comma-separated list of fields to order by
  ascending?: boolean;
  id?: number[];
  tag_id?: number;
  exclude_tag_id?: number;
  slug?: string[];
  tag_slug?: string;
  related_tags?: boolean;
  active?: boolean;
  archived?: boolean;
  featured?: boolean;
  cyom?: boolean;
  include_chat?: boolean;
  include_template?: boolean;
  recurrence?: string;
  closed?: boolean;
  liquidity_min?: number;
  liquidity_max?: number;
  volume_min?: number;
  volume_max?: number;
  start_date_min?: string;
  start_date_max?: string;
  end_date_min?: string;
  end_date_max?: string;
}

export interface ListSeriesParams {
  limit?: number;
  offset?: number;
  order?: string; // Comma-separated list of fields to order by
  ascending?: boolean;
  slug: string[];
  categories_ids?: number[];
  categories_labels?: string[];
  closed?: boolean;
  include_chat?: boolean;
  recurrence?: string;
}

export interface RelatedTags {
  id: string;
  tagID: number;
  relatedTagID: number;
  rank: number;
}

export interface Profile {
  createdAt:             string;
  proxyWallet:           string;
  profileImage:          string;
  displayUsernamePublic: boolean;
  bio:                   string;
  pseudonym:             string;
  name:                  string;
  users:                 User[];
  xUsername:             string;
  verifiedBadge:         boolean;
}

export interface User {
    id:      string;
    creator: boolean;
    mod:     boolean;
}

export interface SearchParams {
  q: string;
  cache?: boolean;
  events_status?: string;
  limit_per_type?: number;
  page?: number;
  event_tag?: string[];
  keep_closed_markets?: boolean;
  sort?: string;
  ascending?: boolean;
  search_tags?: boolean;
  search_profiles?: boolean;
  recurrence?: string;
  exclude_tag_id?: number[];
  optimized?: boolean;
}

export interface SearchResult {
  events: Event[];
  tags: Tag[];
  profiles: Profile[];
  pagination: {
    hasMore: boolean;
    totalResults: number;
  }
}
