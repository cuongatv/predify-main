export interface Serie {
    additional_prohibitions: null;
    category:                string;
    contract_terms_url:      string;
    contract_url:            string;
    fee_multiplier:          number;
    fee_type:                string;
    frequency:               string;
    settlement_sources:      SettlementSource[];
    tags:                    string[];
    ticker:                  string;
    title:                   string;
    product_metadata:        ProductMetadata;
}

export interface SettlementSource {
    name: string;
    url:  string;
}

export interface ProductMetadata {
    scope: string;
}

export interface Event {
    event_ticker:           string;
    series_ticker:          string;
    sub_title:              string;
    title:                  string;
    collateral_return_type: string;
    mutually_exclusive:     boolean;
    category:               string;
    available_on_brokers:   boolean;
    product_metadata:       ProductMetadata;
    strike_date:            Date;
    strike_period:          string;
    markets:                Market[];
}

export interface Market {
    ticker:                     string;
    event_ticker:               string;
    market_type:                string;
    title:                      string;
    subtitle:                   string;
    yes_sub_title:              string;
    no_sub_title:               string;
    created_time:               Date;
    updated_time:               Date;
    open_time:                  Date;
    close_time:                 Date;
    expiration_time:            Date;
    latest_expiration_time:     Date;
    settlement_timer_seconds:   number;
    status:                     string;
    response_price_units:       string;
    yes_bid:                    number;
    yes_bid_dollars:            string;
    yes_ask:                    number;
    yes_ask_dollars:            string;
    no_bid:                     number;
    no_bid_dollars:             string;
    no_ask:                     number;
    no_ask_dollars:             string;
    last_price:                 number;
    last_price_dollars:         string;
    volume:                     number;
    volume_fp:                  string;
    volume_24h:                 number;
    volume_24h_fp:              string;
    result:                     string;
    can_close_early:            boolean;
    open_interest:              number;
    open_interest_fp:           string;
    notional_value:             number;
    notional_value_dollars:     string;
    previous_yes_bid:           number;
    previous_yes_bid_dollars:   string;
    previous_yes_ask:           number;
    previous_yes_ask_dollars:   string;
    previous_price:             number;
    previous_price_dollars:     string;
    liquidity:                  number;
    liquidity_dollars:          string;
    expiration_value:           string;
    tick_size:                  number;
    rules_primary:              string;
    rules_secondary:            string;
    price_level_structure:      string;
    price_ranges:               PriceRange[];
    expected_expiration_time:   Date;
    settlement_value:           number;
    settlement_value_dollars:   string;
    settlement_ts:              Date;
    fee_waiver_expiration_time: Date;
    early_close_condition:      string;
    strike_type:                string;
    floor_strike:               number;
    cap_strike:                 number;
    functional_strike:          string;
    custom_strike:              ProductMetadata;
    mve_collection_ticker:      string;
    mve_selected_legs:          MveSelectedLeg[];
    primary_participant_key:    string;
    is_provisional:             boolean;
}

export interface MveSelectedLeg {
    event_ticker:                 string;
    market_ticker:                string;
    side:                         string;
    yes_settlement_value_dollars: string;
}

export interface PriceRange {
    start: string;
    end:   string;
    step:  string;
}

export interface Milestone {
    id:                    string;
    category:              string;
    type:                  string;
    start_date:            Date;
    related_event_tickers: string[];
    title:                 string;
    notification_message:  string;
    details:               ProductMetadata;
    primary_event_tickers: string[];
    last_updated_ts:       Date;
    end_date:              Date;
    source_id:             string;
}

export interface ListSeriesParams {
  category?: string;
  tags?: string;
  include_product_metadata?: boolean;
  include_volume?: boolean;
}

export interface ListSeriesResponse {
  series: Serie[];
}

export interface GetSeriesResponse {
  series: Serie;
}

export interface ListMarketsParams {
  limit?: number; //Number of results per page. Defaults to 100. Maximum value is 1000. Required range: 1 <= x <= 1000
  cursor?: string; // Pagination cursor. Use the cursor value returned from the previous response to get the next page of results. Leave empty for the first page.
  event_ticker?: string; // Event ticker of desired positions. Multiple event tickers can be provided as a comma-separated list (maximum 10).
  series_ticker?: string;
  min_created_ts?: number;
  max_created_ts?: number;
  min_updated_ts?: number; // Return markets updated later than this Unix timestamp. Incompatible with any other filters.
  max_close_ts?: number;
  min_close_ts?: number;
  min_settled_ts?: number;
  max_settled_ts?: number;
  status?: string; // Filter by market status. Leave empty to return markets with any status. Available options: unopened, open, paused, closed, settled
  tickers?: string; // Filter by specific market tickers. Comma-separated list of market tickers to retrieve.
  mve_filter?: string;
  include_product_metadata?: boolean;
  include_volume?: boolean;
}

export interface ListMarketsResponse {
  markets: Market[];
  cursor: string;
}

export interface ListEventsParams {
  limit?: number; /// Parameter to specify the number of results per page. Defaults to 200. Maximum value is 200. Required range: 1 <= x <= 200
  cursor?: string; /// Pagination cursor. Use the cursor value returned from the previous response to get the next page of results. Leave empty for the first page.
  with_nested_markets?: boolean;
  with_milestones?: boolean;
  status?: string; // Filter by event status. Possible values are 'open', 'closed', 'settled'. Leave empty to return events with any status.
  series_ticker?: string;
  min_close_ts?: number;
}

export interface ListEventsResponse {
  events: Event[];
  cursor: string;
  milestones?: Milestone[];
}

export interface GetEventParams {
  with_nested_markets?: boolean;
}

export interface GetEventResponse {
  event: Event;
}

export interface Trade {
  trade_id:          string;
  ticker:            string;
  price:             number;
  count:             number;
  count_fp:          string;
  yes_price:         number;
  no_price:          number;
  yes_price_dollars: string;
  no_price_dollars:  string;
  taker_side:        string;
  created_time:      Date;
}

export interface GetTradesParams {
  limit?: number;
  cursor?: string;
  ticker?: string; // Filter by market ticker
  min_ts?: number;
  max_ts?: number;
}

export interface GetTradesResponse {
  trades: Trade[];
  cursor: string;
}
